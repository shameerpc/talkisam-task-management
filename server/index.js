import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

import { connectRedis, disconnectRedis } from './config/redis.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

// Fail fast on missing configuration instead of failing later at request time.
const requiredEnvVars = ['MONGO_URI', 'JWT_SECRET'];
if (isProduction) requiredEnvVars.push('CLIENT_URL');

const missingEnvVars = requiredEnvVars.filter((key) => !process.env[key]?.trim());
if (missingEnvVars.length > 0) {
  console.error(`Missing required environment variable(s): ${missingEnvVars.join(', ')}`);
  console.error('Copy server/.env.example to server/.env (local) or set them in the Render dashboard.');
  process.exit(1);
}

// Validate the connection string early so a typo fails at boot, not on the first request.
const mongoUri = process.env.MONGO_URI.trim();
if (!/^mongodb(\+srv)?:\/\//.test(mongoUri)) {
  console.error('MONGO_URI must start with mongodb:// or mongodb+srv://');
  process.exit(1);
}

if (process.env.JWT_SECRET.trim().length < 32) {
  console.warn('JWT_SECRET is shorter than 32 characters. Use a long random value in production.');
}

const app = express();

// Render terminates TLS and forwards the client IP via X-Forwarded-For.
// express-rate-limit requires this to identify clients correctly.
if (isProduction) {
  app.set('trust proxy', 1);
}

// CLIENT_URL may contain a comma-separated list (e.g. production + Vercel preview URLs).
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// Local development fallback when CLIENT_URL is not set.
if (allowedOrigins.length === 0 && !isProduction) {
  allowedOrigins.push('http://localhost:5173');
}

// A production service with no usable origin would silently block every
// browser request, so fail fast instead.
if (isProduction && allowedOrigins.length === 0) {
  console.error('CLIENT_URL must contain at least one valid origin (comma-separated).');
  process.exit(1);
}

const invalidOrigins = allowedOrigins.filter((origin) => !/^https?:\/\//i.test(origin));
if (invalidOrigins.length > 0) {
  console.warn(
    `CLIENT_URL entries should start with http:// or https://: ${invalidOrigins.join(', ')}`
  );
}

if (allowedOrigins.length > 0) {
  console.log(`CORS allowed origin(s): ${allowedOrigins.join(', ')}`);
}

// 1. Security HTTP headers (sets X-Content-Type-Options, X-Frame-Options, HSTS, hides X-Powered-By)
app.use(helmet());

// 2. CORS with credentials for HttpOnly cookies
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin, server-to-server and health-check requests (no Origin header).
      if (!origin) return callback(null, true);

      const normalizedOrigin = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalizedOrigin)) return callback(null, true);

      console.warn(`Blocked CORS request from origin: ${origin}`);
      return callback(null, false);
    },
    credentials: true
  })
);

app.use(express.json({ limit: '10kb' })); // Also caps JSON body size against payload floods
app.use(cookieParser());

// Health checks (excluded from /api rate limiting).
// Render can use GET /health; GET / is kept for backward compatibility.
const healthCheck = (req, res) => {
  const dbStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };

  res.status(200).json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    database: dbStates[mongoose.connection.readyState] || 'unknown'
  });
};

app.get('/', healthCheck);
app.get('/health', healthCheck);

// 3. Global API Rate Limiting + Routes
app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.originalUrl} not found` });
});

// Centralized Error Handler
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  const statusCode = err.status || err.statusCode || 500;

  if (statusCode >= 500) {
    console.error(err.stack || err);
  }

  res.status(statusCode).json({
    // Never leak stack traces, driver errors or internal details in production.
    message:
      statusCode >= 500 && isProduction
        ? 'Internal Server Error'
        : err.message || 'Internal Server Error'
  });
});

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  try {
    await mongoose.connect(mongoUri);
    console.log(
      `MongoDB connected (database: ${mongoose.connection.name}, host: ${mongoose.connection.host})`
    );

    // Bind to all interfaces so Render (and Docker) can reach the service.
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server listening on 0.0.0.0:${PORT} (${NODE_ENV})`);
    });

    // Redis is optional: connect in the background so an unreachable Redis
    // instance can never block HTTP startup or Render's health check.
    connectRedis();

    // Render sends SIGTERM before restarting/redeploying the service.
    const shutdown = (signal) => {
      console.log(`${signal} received, shutting down gracefully`);
      server.close(async () => {
        try {
          await mongoose.connection.close();
          await disconnectRedis();
        } finally {
          process.exit(0);
        }
      });

      // Do not hang forever if a connection refuses to close.
      setTimeout(() => process.exit(1), 10000).unref();
    };

    ['SIGINT', 'SIGTERM'].forEach((signal) => {
      process.on(signal, () => shutdown(signal));
    });
  } catch (err) {
    console.error('Startup failed:', err.message);
    process.exit(1);
  }
};

startServer();
