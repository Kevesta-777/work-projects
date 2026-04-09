# Production-like login and developer testing (without Render)

This doc explains how login works in production/staging and how developers test when **not** using Render.

---

## How developers test today (local)

Developers run **two processes** and point the frontend at the API:

1. **API server** (Node)
   ```bash
   cd server
   npm install
   # Set .env: DATABASE_URL, SESSION_SECRET, FRONTEND_URL=http://localhost:5173, etc.
   npm run dev
   ```
   Runs at `http://localhost:5000` (API at `http://localhost:5000/api`).

2. **Web client** (Vite)
   ```bash
   cd client
   npm install
   # .env: VITE_API_URL=http://localhost:5000/api
   npm run dev
   ```
   Runs at `http://localhost:5173`.

**Why login works locally**

- Frontend sends requests to `http://localhost:5000/api` with `credentials: "include"`.
- Server CORS allows `http://localhost:5173` (from `FRONTEND_URL` or default).
- Server sets session cookie for `localhost:5000`; browser sends it on same-origin API calls.  
  (Same “origin” in practice: devs often use one browser tab for app and API is same host or CORS allows the origin.)

So: **developer testing = run API + client locally and set `VITE_API_URL` and `FRONTEND_URL`.**

---

## What’s needed for production-like / production login

Login is **cookie-based sessions** and **CORS with credentials**. For it to work when the app is served from a “production-like” or real production URL, you need the following.

### 1. API and frontend URLs

- **API** must be reachable at one base URL (e.g. `https://api.localito.com` or `https://your-api.example.com`).
- **Frontend** must be built with that API base URL so all `fetch(..., { credentials: "include" })` go to the same API.

### 2. Environment variables

**On the API server**

| Variable        | Purpose |
|----------------|---------|
| `FRONTEND_URL` | Allowed CORS origin(s). Comma-separated if multiple (e.g. `https://app.localito.com,https://localito.com`). Must exactly match the browser origin. |
| `SESSION_SECRET` | Strong secret for signing session cookies (use a long random string in production). |
| `NODE_ENV=production` | So the server sets `secure` and `sameSite: none` on the session cookie. |

**At frontend build time**

| Variable        | Purpose |
|----------------|---------|
| `VITE_API_URL` | Full API base URL the browser will call (e.g. `https://api.localito.com/api`). Baked into the client bundle at build time. |

So for production-like:

- **API:** `FRONTEND_URL=https://your-app-url.com` (or multiple origins, comma-separated), `SESSION_SECRET=...`, `NODE_ENV=production`.
- **Frontend build:** `VITE_API_URL=https://api.your-domain.com/api` (or whatever your API URL is).

### 3. HTTPS and cookies

- **HTTPS** is required in production: session cookie uses `secure: true` when `NODE_ENV=production`.
- **Same-origin / cross-origin:**  
  - If frontend is `https://app.localito.com` and API is `https://api.localito.com`, the cookie is set by `api.localito.com`. With `sameSite: "none"` and `secure: true`, the browser will send that cookie on requests from `app.localito.com` to `api.localito.com` (cross-origin with credentials).  
  - The server is already configured for this in `server/src/app.ts` (trust proxy, secure cookie, `sameSite: "none"` in production).

### 4. CORS

- The API only allows origins listed in `FRONTEND_URL`.  
- The frontend origin (e.g. `https://app.localito.com`) must be **exactly** in `FRONTEND_URL` (no trailing slash, correct scheme and host).

### 5. Google OAuth (if used)

- Google OAuth redirects back to the API; the API then redirects the browser to the frontend using `FRONTEND_URL` (e.g. `FRONTEND_URL/login/customer` or `/business/dashboard`). So `FRONTEND_URL` must be the real app URL where you want users to land after login.
- In Google Cloud Console, redirect URIs must include your API callback URL (e.g. `https://api.localito.com/api/auth/google/callback`).

---

## Checklist for “production-like” login

1. **API**
   - Runs over **HTTPS**.
   - `NODE_ENV=production`.
   - `FRONTEND_URL` = exact frontend origin(s) (e.g. `https://app.localito.com`).
   - `SESSION_SECRET` set to a strong secret.
   - Database (and any session store) reachable; session store is PostgreSQL (`connect-pg-simple`), so the same DB the API uses is enough.

2. **Frontend**
   - Built with `VITE_API_URL` = your API base URL (e.g. `https://api.localito.com/api`).
   - Served over **HTTPS** from the same origin you put in `FRONTEND_URL`.

3. **Browser**
   - Open the **frontend** URL (e.g. `https://app.localito.com`).  
   - Login: frontend sends credentials to `VITE_API_URL` with `credentials: "include"`; API sets cookie and allows origin via CORS.

If any of these are wrong (wrong origin, HTTP instead of HTTPS, wrong `VITE_API_URL`), login can fail or cookies may not be sent.

---

## Not using Render: where to run things

You can run the same stack anywhere. The **only** requirement is that the API has the env vars above and the frontend is built with the correct `VITE_API_URL`.

Examples:

- **VPS (e.g. Ubuntu on DigitalOcean, AWS EC2, etc.)**  
  - Run API with `node`/`npm run start` (or PM2), put Nginx (or Caddy) in front for HTTPS and optionally serve the built frontend from the same machine.
  - Set `FRONTEND_URL` and `SESSION_SECRET` (and DB, etc.) in the environment.

- **Frontend on Vercel / Netlify, API elsewhere**  
  - Build the client with `VITE_API_URL=https://your-api.com/api`.  
  - On the API server set `FRONTEND_URL=https://your-vercel-or-netlify-url.com` (exact origin).  
  - API can be on Railway, Fly.io, your own VPS, etc.

- **Single domain with path-based routing**  
  - e.g. `https://localito.com` = frontend, `https://localito.com/api` = proxy to API.  
  - Then `VITE_API_URL=https://localito.com/api` and `FRONTEND_URL=https://localito.com`. Cookie is same site, so no cross-origin cookie issues.

So: **production-like login works the same whether you use Render or not**; you just need the right URLs and env vars wherever you host.

---

## Quick “production-like” test (e.g. on one machine)

1. **API**
   ```bash
   cd server
   export NODE_ENV=production
   export FRONTEND_URL=https://your-frontend-url.com   # or http for local HTTPS tunnel
   export SESSION_SECRET=some-long-random-secret
   # ... DB and other vars
   npm run dev
   ```

2. **Frontend**
   ```bash
   cd client
   export VITE_API_URL=https://your-api-url.com/api
   npm run build
   npm run preview
   ```
   Or serve the `dist` folder with any static server over HTTPS.

3. **Browser**  
   Open the frontend URL and try login. If it fails, check:
   - Browser devtools → Network: request to `/api/auth/login` (or signup) and response (Set-Cookie, CORS headers).
   - Console for CORS or cookie errors.
   - That `FRONTEND_URL` exactly matches the origin in the address bar.

---

## Summary

| Question | Answer |
|----------|--------|
| How do developers test without Render? | Run API and client locally; set `VITE_API_URL=http://localhost:5000/api` and `FRONTEND_URL=http://localhost:5173` (or their local URLs). |
| How do we get production(-like) login to work? | HTTPS, correct `FRONTEND_URL` and `VITE_API_URL`, strong `SESSION_SECRET`, and CORS allowing the frontend origin. Same whether you use Render or another host. |
| Where can we host if not Render? | Anywhere (VPS, Vercel+Railway, single domain with /api proxy, etc.) as long as the API has the right env vars and the frontend is built with the right API URL. |
