import axios from 'axios';

// VITE_API_URL must include the /api suffix, e.g.
// https://your-backend.onrender.com/api
const configuredBaseUrl = import.meta.env.VITE_API_URL?.trim();

// Centralised API base URL: no production URL is hardcoded, and localhost is
// only compiled in for development builds. Trailing slashes are removed so
// both ".../api" and ".../api/" work.
const baseURL = (
  configuredBaseUrl ||
  (import.meta.env.DEV ? 'http://localhost:5000/api' : '')
).replace(/\/+$/, '');

if (import.meta.env.PROD && !baseURL) {
  // Fails loudly instead of silently pointing a production build at localhost.
  console.error(
    '[api] VITE_API_URL is not set. Configure it in Vercel and redeploy ' +
      '(for example: https://<your-backend>.onrender.com/api).'
  );
}

const api = axios.create({
  baseURL,
  withCredentials: true // Sends & receives HttpOnly cookies automatically
});

// A production build without VITE_API_URL cannot reach the backend. Reject with
// a clear message instead of silently calling the Vercel domain.
if (!baseURL) {
  api.interceptors.request.use(() =>
    Promise.reject(
      new Error('API base URL is not configured. Set VITE_API_URL in Vercel and redeploy.')
    )
  );
}

export default api;
