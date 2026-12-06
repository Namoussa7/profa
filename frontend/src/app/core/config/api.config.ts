// Vercel: the site and the API are two Vercel projects (profa-mali and kalanlink-api).
// Render (legacy): the static site and the API lived on different onrender.com hosts.
// Docker Compose / Nginx: the API is proxied on the same origin under /api.
// `ng serve` (port 4200): the backend runs locally on 8080.
const loc = typeof window !== 'undefined' ? window.location : null;

export const API_BASE_URL =
  loc && /vercel\.app$/.test(loc.hostname) ? 'https://kalanlink-api.vercel.app'
  : loc && /onrender\.com$/.test(loc.hostname) ? 'https://profa-backend.onrender.com'
  : loc && loc.port === '4200' ? 'http://localhost:8080'
  : '';
