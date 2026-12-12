# Talkisam ERP — Task Management System

A full-stack MERN task management portal built for the Talkisam Pvt Ltd technical assessment.
Admins create and assign tasks; employees update progress and add remarks. The app includes
JWT authentication, role-based dashboards, filtering, pagination, MongoDB aggregation analytics,
optional Redis caching and production-ready security defaults.

---

## Table of contents

- [Project overview](#project-overview)
- [Features](#features)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Local installation](#local-installation)
- [Environment variables](#environment-variables)
- [Running locally](#running-locally)
- [API documentation](#api-documentation)
- [Demo credentials](#demo-credentials)
- [Deployment](#deployment)
- [Production checklist](#production-checklist)
- [Git & GitHub](#git--github)
- [Known limitations](#known-limitations)

---

## Project overview

| Area | Details |
| --- | --- |
| Frontend | React 19 + Vite, Axios, role-based dashboards |
| Backend | Node.js + Express 5, JWT in HttpOnly cookies, bcrypt |
| Database | MongoDB (Atlas in production) via Mongoose |
| Cache | Optional Redis (stats cache; app runs without it) |
| Auth | JWT + bcrypt, HttpOnly cookies, admin/user roles |
| Deployment | Vercel (client) + Render (server) + MongoDB Atlas |

---

## Features

### Authentication & security
- Register / login / logout with JWT stored in an **HttpOnly cookie**.
- Passwords hashed with **bcrypt**.
- Role-based access control: `admin` and `user`.
- Public registration always creates an **employee** (`user`) account; admins are seeded explicitly.
- Helmet security headers, CORS restricted to the configured frontend origin.
- Global API rate limiting and a stricter login limiter.
- Request body size limit (10 kB) and centralized error handling.
- Production errors never expose stack traces or database internals.

### Admin dashboard
- KPI cards: total, pending, in-progress, under-review, completed, overdue.
- Create and assign tasks (department, priority, due date, assignee).
- Per-employee workload summary (MongoDB `$facet` / `$group` / `$lookup` aggregation).
- Master task table with search, employee, status, priority, department and overdue filters.
- Server-side pagination, inline status changes, task deletion.
- View employee completion remarks.

### Employee dashboard
- Only the logged-in employee's assigned tasks are returned (enforced server-side).
- Search, status, priority and overdue filters with pagination.
- Update workflow status and submit progress/completion remarks.

### Infrastructure
- **Redis is optional**: used as a 5-minute cache for dashboard statistics.
- If Redis is unavailable or `REDIS_URL` is unset, the API continues using MongoDB.
- Health-check endpoint at `/health` (`/` is kept as an alias).

---

## Technology stack

**Frontend:** React 19, Vite 8, Axios, lucide-react, ESLint
**Backend:** Node.js 20+, Express 5, Mongoose 9, jsonwebtoken, bcryptjs, helmet, cors, cookie-parser, express-rate-limit
**Database:** MongoDB Atlas
**Cache:** Redis (optional)
**Deployment:** Vercel (frontend), Render (backend)

---

## Project structure

```text
talkisam-task-app/
├── client/                     # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── api/axios.js        # Centralised Axios instance (VITE_API_URL)
│   │   ├── components/
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── AuthForm.jsx
│   │   │   └── UserDashboard.jsx
│   │   ├── context/AuthContext.jsx
│   │   ├── hooks/useDebounce.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── vercel.json             # SPA rewrite for Vercel
│   ├── package.json
│   └── vite.config.js
├── server/                     # Express backend
│   ├── config/redis.js         # Optional Redis client + stats cache
│   ├── controllers/
│   │   ├── authController.js
│   │   └── taskController.js
│   ├── middleware/
│   │   ├── auth.js             # protect + authorize
│   │   └── rateLimiter.js
│   ├── models/
│   │   ├── Task.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── taskRoutes.js
│   ├── .env.example
│   ├── index.js                # App bootstrap, CORS, startup validation
│   ├── seed.js                 # Creates the demo admin
│   └── package.json
├── render.yaml                 # Render Blueprint (optional)
├── DEPLOYMENT.md               # Step-by-step deployment checklist
└── README.md
```

---

## Local installation

### Prerequisites

- Node.js **20.19+**
- npm 10+
- MongoDB available locally (this project uses the existing `talkisam-mongo` Docker container)
- Redis **optional** (only for dashboard caching; local container `talkisam-redis`)

### Database configuration: local vs production

| Environment | Where configured | `MONGO_URI` |
| --- | --- | --- |
| Local development | `server/.env` (gitignored) | `mongodb://127.0.0.1:27017/talkisam_erp` |
| Production | Render dashboard environment variables | `mongodb+srv://<db-user>:<db-password>@cluster0.ryyra81.mongodb.net/talkisam_erp?...` |

Production **never** reads `server/.env`. Render injects `MONGO_URI` at runtime, and
`server/.env` is never committed.

### Local MongoDB (Docker)

This project does not ship a `docker-compose.yml` because the existing container owns its
data in Docker volumes. Recreating it could make the data appear lost.

```bash
# Check whether the MongoDB container is running
docker ps --filter name=talkisam-mongo

# Start the existing container if it is stopped (same container, same data)
docker start talkisam-mongo

# Optional Redis cache container
docker ps --filter name=talkisam-redis
docker start talkisam-redis
```

The matching local connection strings are:

```env
MONGO_URI=mongodb://127.0.0.1:27017/talkisam_erp
REDIS_URL=redis://127.0.0.1:6379
```

> Do not run `docker compose down -v`, `docker rm talkisam-mongo` or
> `docker system prune --volumes`; those can remove local database data.

### 1. Clone the repository

```bash
git clone https://github.com/YOUR-USERNAME/YOUR-REPO.git
cd YOUR-REPO
```

### 2. Install the backend

```bash
cd server
npm install
```

Create `server/.env` from the example:

```bash
# Windows
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

Edit `server/.env` if needed. Keep the local Docker connection string for development; the
MongoDB Atlas URI belongs only in Render's environment variables.

### 3. Seed the demo admin (optional but recommended)

```bash
npm run seed
```

This creates the admin account listed in [Demo credentials](#demo-credentials).
Override the defaults with `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` if needed.

### 4. Install the frontend

```bash
cd ../client
npm install
```

Create `client/.env`:

```bash
# Windows
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

Default content:

```env
VITE_API_URL=http://localhost:5000/api
```

### 5. Start both servers

Backend (`http://localhost:5000`):

```bash
cd server
npm run dev
```

Frontend (`http://localhost:5173`):

```bash
cd client
npm run dev
```

---

## Environment variables

### Backend (`server/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | Yes | `development` locally, `production` on Render |
| `PORT` | No | Server port. Render injects this automatically; local default `5000` |
| `MONGO_URI` | Yes | Local: `mongodb://127.0.0.1:27017/talkisam_erp`. Production: Atlas URI set in Render (never committed) |
| `JWT_SECRET` | Yes | Long random string used to sign JWTs |
| `CLIENT_URL` | Yes in production | Allowed frontend origin(s), comma-separated for production + preview URLs. Trailing slashes are removed |
| `REDIS_URL` | No | Managed Redis URL. Omit to disable Redis |
| `ADMIN_NAME` | No | Seed admin name (default `Admin Demo`) |
| `ADMIN_EMAIL` | No | Seed admin email (default `admin@talkisam.com`) |
| `ADMIN_PASSWORD` | No | Seed admin password (default `123456`) |

The backend refuses to start if `MONGO_URI` or `JWT_SECRET` is missing, or if `CLIENT_URL`
is missing while `NODE_ENV=production`.

### Frontend (`client/.env`, Vercel)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | Yes | Full backend API base URL **including `/api`**. Trailing slashes are accepted and removed. A production build without it fails API calls with a clear error |

> **Security note:** every `VITE_*` variable is embedded in the JavaScript bundle.
> Never put secrets, API keys or database credentials in `client/.env`.

---

## API documentation

Base URL (local): `http://localhost:5000/api`

All responses are JSON. Authentication uses the `token` HttpOnly cookie set by login/register.
The API also accepts `Authorization: Bearer <token>` for tools such as Postman or curl.

### Health

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | Health check (`status`, `uptime`, `database`) |
| GET | `/` | Public | Alias of `/health` (backward compatibility) |

### Authentication

| Method | Endpoint | Access | Body / notes |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | `{ name, email, password }` — creates a `user`; returns user + sets cookie |
| POST | `/auth/login` | Public (5 req/min/IP) | `{ email, password }` — returns user + sets cookie |
| POST | `/auth/logout` | Public | Clears the auth cookie |
| GET | `/auth/me` | Private | Returns the authenticated user |
| GET | `/auth/users` | Admin | Returns all employees (`role: user`) for assignment |

### Tasks

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/tasks` | Private | Admin: all tasks. User: only their assigned tasks |
| POST | `/tasks` | Admin | Create/assign: `{ title, description, department, priority, dueDate, assignedTo }` |
| PATCH | `/tasks/:id/status` | Private | Update `{ status, userRemarks }`; employees may update only their own tasks |
| PUT | `/tasks/:id` | Admin | Full edit / reassignment |
| DELETE | `/tasks/:id` | Admin | Delete a task |
| GET | `/tasks/stats` | Admin | Aggregated KPI + workload data (cached in Redis when available) |

**Supported `GET /tasks` query parameters**

| Parameter | Example | Description |
| --- | --- | --- |
| `search` | `invoice` | Case-insensitive title/description search |
| `status` | `pending` | `pending`, `in-progress`, `under-review`, `completed` |
| `priority` | `high` | `low`, `medium`, `high`, `critical` |
| `department` | `Engineering` | Department filter (admin only) |
| `assignedTo` | `<user id>` | Employee filter (admin only) |
| `overdue` | `true` | Only past-due, non-completed tasks |
| `page` | `1` | Page number (default `1`) |
| `limit` | `6` | Page size (default `6`) |

**Task status values:** `pending`, `in-progress`, `under-review`, `completed`
**Priority values:** `low`, `medium`, `high`, `critical`
**Departments:** `Engineering`, `Operations`, `Marketing`, `HR`, `General`

Status codes used: `200`, `201`, `400`, `401`, `403`, `404`, `409`, `429`, `500`.

---

## Demo credentials

The seed script creates this assessment/demo account:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@talkisam.com` | `123456` |

The login screen also provides a **One-Click Admin Demo Login** button.

> **Important:** these are demo-only credentials. Change them before using the app with real
> data (`ADMIN_EMAIL` / `ADMIN_PASSWORD` when seeding, or update the user in MongoDB).

Employee accounts are created through the registration form and start with the `user` role.

---

## Deployment

### 1. MongoDB Atlas

1. Create a free cluster and database user.
2. Allow network access from Render. For a free-tier assessment, `0.0.0.0/0` is typical;
   restrict it for real production.
3. Copy the connection string for this project's cluster:
   `mongodb+srv://<db-user>:<db-password>@cluster0.ryyra81.mongodb.net/talkisam_erp?retryWrites=true&w=majority&appName=Cluster0`
4. Never commit this string.

### 2. Backend on Render

Create a **Web Service** (or use the included `render.yaml` Blueprint):

| Setting | Value |
| --- | --- |
| Root Directory | `server` |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/health` |

Environment variables:

```env
NODE_ENV=production
MONGO_URI=mongodb+srv://<db-user>:<db-password>@cluster0.ryyra81.mongodb.net/talkisam_erp?retryWrites=true&w=majority&appName=Cluster0
JWT_SECRET=<long random secret>
CLIENT_URL=https://YOUR-VERCEL-APP.vercel.app
REDIS_URL=            # optional; omit if not using Redis
```

Notes:
- Do **not** set `REDIS_URL=redis://127.0.0.1:6379` on Render.
- `CLIENT_URL` must be the exact Vercel origin, without a trailing slash.
- `PORT` is provided by Render automatically.
- The backend enables `trust proxy` in production so rate limiting works behind Render.

### 3. Frontend on Vercel

Import the repository and configure:

| Setting | Value |
| --- | --- |
| Root Directory | `client` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |

Environment variable:

```env
VITE_API_URL=https://<your-backend>.onrender.com/api
```

`client/vercel.json` rewrites all routes to `index.html`, so refreshing any path
does not return a 404.

### 4. Connect the two

1. Deploy the backend first and copy its URL.
2. Set `VITE_API_URL` on Vercel and redeploy (Vite embeds it at build time).
3. Set `CLIENT_URL` on Render to the Vercel URL and redeploy/restart the backend.
   For Vercel preview deployments, add each preview origin as a comma-separated value.
4. Log in with the demo admin, then create an employee account.

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for a full checklist and verification commands.

---

## Production checklist

- [ ] MongoDB Atlas cluster reachable from Render; strong database password.
- [ ] `JWT_SECRET` is long, random and only stored in Render environment variables.
- [ ] `server/.env` and `client/.env` are untracked (`git status` confirms).
- [ ] `CLIENT_URL` matches the exact Vercel production origin (no trailing slash); preview origins are comma-separated.
- [ ] `VITE_API_URL` ends with `/api`, points to the Render service, and has no localhost.
- [ ] `NODE_ENV=production` on Render (enables `Secure`/`SameSite=None` cookies).
- [ ] Demo admin password changed or the account removed for real data.
- [ ] `npm run build` succeeds in `client/`.
- [ ] Backend health check `GET /health` returns `200`.
- [ ] Login, logout, session refresh and role restrictions verified in production.
- [ ] No secrets appear in the repository or the browser bundle.

---

## Git & GitHub

```bash
# From the project root (only if Git is not initialised yet)
git init

# Review what will be committed — .env files must NOT appear
git status
git add .
git commit -m "chore: prepare MERN task management app for production"

# Connect your repository (create it on GitHub first)
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main
```

If a remote already exists:

```bash
git remote set-url origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main
```

---

## Known limitations

- Redis is an optional cache; rate-limit counters use the in-memory store on a single
  Render instance. Redis-backed rate limiting would require a shared store.
- The frontend uses role-based dashboards rather than React Router routes. Vercel SPA
  rewrites are configured for future route additions.
- The seed script intentionally ships demo credentials for the assessment. Replace them
  for any non-demo deployment.
