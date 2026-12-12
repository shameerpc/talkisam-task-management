import axios from 'axios';

// VITE_API_URL must include the /api suffix, e.g.
// https://your-backend.onrender.com/api
const configuredBaseUrl = import.meta.env.VITE_API_URL?.trim();

if (import.meta.env.PROD && !configuredBaseUrl) {
  // Fails loudly instead of silently pointing a production build at localhost.
  console.error(
    '[api] VITE_API_URL is not set. Configure it in Vercel and redeploy ' +
      '(for example: https://your-backend.onrender.com/api).'
  );
}

// Centralised API base URL: no production URL is hardcoded, and localhost is
// only compiled in for development builds.
const baseURL = (
  configuredBaseUrl ||
  (import.meta.env.DEV ? 'http://localhost:5000/api' : '')
).replace(/\/+$/, '');

const api = axios.create({
  baseURL,
  withCredentials: true // Sends & receives HttpOnly cookies automatically
});

export default api;
