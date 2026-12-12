import { createClient } from 'redis';

// Redis is optional. It is only enabled when REDIS_URL is explicitly provided,
// so deployments without Redis never try to reach a non-existent localhost instance.
const redisUrl = process.env.REDIS_URL?.trim();

let redisClient = null;
let isRedisReady = false;

if (!redisUrl) {
  console.log('REDIS_URL not set - Redis disabled, using MongoDB for all reads.');
} else {
  redisClient = createClient({ url: redisUrl });

  redisClient.on('ready', () => {
    isRedisReady = true;
    console.log('Redis connected');
  });

  redisClient.on('error', (err) => {
    isRedisReady = false;
    console.warn('Redis unavailable (falling back to MongoDB/memory):', err.message);
  });
}

export const connectRedis = async () => {
  if (!redisClient) return;

  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
  } catch (err) {
    console.warn('Skipping Redis connection:', err.message);
  }
};

export const disconnectRedis = async () => {
  if (!redisClient?.isOpen) return;

  try {
    await redisClient.quit();
  } catch {
    // Ignore shutdown errors.
  }
};

export const STATS_CACHE_KEY = 'erp:tasks:stats';

export const getCachedStats = async () => {
  if (!redisClient || !isRedisReady) return null;

  try {
    const cached = await redisClient.get(STATS_CACHE_KEY);
    return cached ? JSON.parse(cached) : null;
  } catch {
    return null;
  }
};

export const setCachedStats = async (data, ttlSeconds = 300) => {
  if (!redisClient || !isRedisReady) return;

  try {
    await redisClient.setEx(STATS_CACHE_KEY, ttlSeconds, JSON.stringify(data));
  } catch {
    // Ignore cache write errors
  }
};

export const invalidateStatsCache = async () => {
  if (!redisClient || !isRedisReady) return;

  try {
    await redisClient.del(STATS_CACHE_KEY);
  } catch {
    // Ignore cache delete errors
  }
};

export default redisClient;
