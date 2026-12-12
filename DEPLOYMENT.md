# Deployment checklist

Step-by-step production deployment for **Vercel (client) + Render (server) + MongoDB Atlas**.

---

## 0. Pre-deployment (local)

- [ ] Node.js 20.19+ installed (`node -v`).
- [ ] `cd server && npm install` completes without errors.
- [ ] `cd client && npm install` completes without errors.
- [ ] `cd client && npm run build` succeeds and creates `client/dist`.
- [ ] Backend starts locally: `cd server && npm start` (with a valid `server/.env`).
- [ ] `GET http://localhost:5000/health` returns `200` with `{ "status": "ok", ... }`.
- [ ] Login works locally and the `token` cookie is `HttpOnly`.
- [ ] `git status` does not list any `.env` file.

---

## 0.1 Database configuration by environment

| Environment | Config location | `MONGO_URI` value |
| --- | --- | --- |
| Local | `server/.env` (gitignored) | `mongodb://127.0.0.1:27017/talkisam_erp` |
| Production | Render dashboard environment | `mongodb+srv://<db-user>:<db-password>@cluster0.ryyra81.mongodb.net/talkisam_erp?...` |
| Validation runs | Shell environment override | e.g. `mongodb://127.0.0.1:27017/talkisam_task_test` |

- [ ] `server/.env` contains only local development values (no Atlas credentials).
- [ ] Render's `MONGO_URI` is configured in the dashboard; `render.yaml` uses `sync: false`.
- [ ] No `.env` file is tracked by Git.
- [ ] Local Docker container `talkisam-mongo` is reused, not recreated.

---

## 1. MongoDB Atlas

- [ ] Create a cluster and database user.
- [ ] Add a network access rule that allows Render (often `0.0.0.0/0` for demos).
- [ ] Copy the `mongodb+srv://...` connection string into a password manager.
- [ ] Do not paste the URI into the repository.

---

## 2. Backend — Render

Create a **Web Service** (or deploy the `render.yaml` Blueprint).

| Setting | Value |
| --- | --- |
| Repository | your GitHub repo |
| Root Directory | `server` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/health` |

Environment variables:

- [ ] `NODE_ENV=production`
- [ ] `MONGO_URI=mongodb+srv://<db-user>:<db-password>@cluster0.ryyra81.mongodb.net/talkisam_erp?retryWrites=true&w=majority&appName=Cluster0`
- [ ] `JWT_SECRET=<output of `openssl rand -hex 32`>`
- [ ] `CLIENT_URL=https://<your-app>.vercel.app` (no trailing slash). For preview URLs, use a comma-separated list.
- [ ] `REDIS_URL` — set only if using managed Redis; otherwise leave it unset

Deploy and confirm the logs contain:

```text
MongoDB connected
Server listening on port <PORT> (production)
```

If `REDIS_URL` is unset, `Redis disabled` is expected and the app still works.

- [ ] `https://<your-backend>.onrender.com/health` returns `200`.
- [ ] `https://<your-backend>.onrender.com/api/auth/me` returns `401` without a cookie
      (proves the API is reachable and protected).

---

## 3. Frontend — Vercel

| Setting | Value |
| --- | --- |
| Root Directory | `client` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |

- [ ] Add `VITE_API_URL=https://<your-backend>.onrender.com/api` to Production
      (and Preview if desired).
- [ ] Deploy.
- [ ] Confirm a nested URL such as `https://YOUR-APP.vercel.app/login` loads the app
      instead of a 404 (SPA rewrite).

> `VITE_API_URL` is baked into the bundle at build time. After changing it, redeploy.

---

## 4. Post-deployment verification

- [ ] Open the Vercel URL; the login screen loads.
- [ ] One-click admin demo login succeeds (or seed admin exists).
- [ ] Browser devtools → Application → Cookies shows a `token` cookie with
      `HttpOnly`, `Secure`, `SameSite=None`.
- [ ] Admin dashboard loads KPIs, employees and tasks.
- [ ] Create a task assigned to an employee.
- [ ] Register a new employee; verify the account is created as `user`
      (public registration cannot create admins).
- [ ] Log in as that employee and confirm only their assigned tasks are visible.
- [ ] Employee updates status/remarks; admin sees the update.
- [ ] User cannot open admin endpoints: `GET /api/tasks/stats` returns `403`.
- [ ] Refresh the page; the session is restored from the cookie.
- [ ] Logout clears the cookie and returns to the login screen.
- [ ] Check Render logs for CORS warnings or unhandled errors.

### Optional Redis verification

- [ ] Set `REDIS_URL` to a managed Redis instance and redeploy.
- [ ] Logs show `Redis connected`.
- [ ] Call `GET /api/tasks/stats` twice; the second response has
      `"source": "redis-cache"`.

### Rate limiting verification

Behind Render's proxy, requests must not return 500 with
`ERR_ERL_UNEXPECTED_X_FORWARDED_FOR` (the backend enables `trust proxy` in production).

- [ ] Submit more than 5 incorrect logins in a minute; expect `429`.

---

## 5. Security checks

- [ ] `git log -p` / GitHub search shows no secrets, `.env` files or connection strings.
- [ ] `JWT_SECRET` differs from the local development value.
- [ ] Demo admin password changed for any non-assessment deployment.
- [ ] Vercel environment variables contain no secrets other than the public API URL.
- [ ] MongoDB Atlas network access is as restrictive as practical.

---

## 6. Rollback / troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Render exits immediately | Missing `MONGO_URI`/`JWT_SECRET`/`CLIENT_URL` | Add env vars; check logs |
| Login succeeds but next request is 401 | Cross-site cookie rejected | Ensure `NODE_ENV=production`, HTTPS, exact `CLIENT_URL`, CORS credentials |
| `Not allowed by CORS` in browser | `CLIENT_URL` mismatch / trailing slash | Update Render env var; redeploy |
| API calls go to localhost | `VITE_API_URL` missing at build time | Set it in Vercel and redeploy |
| 429 on all API calls behind Render | `trust proxy` error | Confirm backend sets `app.set('trust proxy', 1)` in production |
| Stats never use cache | `REDIS_URL` unset/unreachable | Expected; optional feature |
| Atlas connection timeout | Network access rule | Allow Render egress / `0.0.0.0/0` for demos |
