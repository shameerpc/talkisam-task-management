# Talkisam ERP — Client

React + Vite frontend for the Talkisam ERP task management system.

See the [root README](../README.md) for full setup, environment variables, API
documentation and deployment instructions.

## Quick start

```bash
npm install
copy .env.example .env    # macOS/Linux: cp .env.example .env
npm run dev
```

`client/.env` must contain the backend API base URL including `/api`:

```env
VITE_API_URL=http://localhost:5000/api
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Build for production into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

## Deployment

- Platform: Vercel
- Root Directory: `client`
- Build Command: `npm run build`
- Output Directory: `dist`
- Environment: `VITE_API_URL=https://YOUR-RENDER-BACKEND-URL/api`

`vercel.json` rewrites all routes to `index.html` so refreshes on any path do not 404.
