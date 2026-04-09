# Local test URLs – backend, frontend, Shopify

Use these while testing locally.

---

## Your local servers

| Service   | URL                      | Status   |
|----------|--------------------------|----------|
| Frontend | http://localhost:5173   | Running  |
| Backend  | http://localhost:5000   | Running  |
| API base | http://localhost:5000/api | Same as backend |

---

## Frontend pages to test

- **Home:** http://localhost:5173/
- **Search / marketplace:** http://localhost:5173/search
- **Business login:** http://localhost:5173/login/business
- **Business settings:** http://localhost:5173/business/settings
- **Shopify connect (business):** http://localhost:5173/business/shopify-settings
- **Square connect (business):** http://localhost:5173/business/square-settings
- **Business products:** http://localhost:5173/business/products
- **Business dashboard:** http://localhost:5173/business/dashboard

---

## Shopify Partner Dashboard – set these for local OAuth

In your app **Configuration** (or **App setup** → **URLs**):

1. **App URL**
   ```
   http://localhost:5000/api/shopify/auth
   ```

2. **Allowed redirection URL(s)** – add:
   ```
   http://localhost:5000/api/shopify/callback
   ```

Save. Then “Connect with Shopify” from the frontend will work.

---

## API endpoints (for reference)

- Health: http://localhost:5000/api/health
- Shopify OAuth start (use from frontend “Connect”): http://localhost:5000/api/shopify/auth?shop=YOUR-STORE.myshopify.com
- Shopify callback (Shopify redirects here): http://localhost:5000/api/shopify/callback

---

## Quick test flow

1. Open http://localhost:5173/
2. Log in as a **business** user (or sign up).
3. Go to http://localhost:5173/business/shopify-settings
4. Enter your store domain (e.g. `your-store.myshopify.com`).
5. Click **Connect with Shopify** → approve in Shopify → you should land back on Shopify settings with “Connected”.
6. Go to http://localhost:5173/business/products → Create product → enable **Sync stock from EPOS** → choose a **Shopify product**.

Done when: backend and frontend are running and the above URLs are set in Partner Dashboard.
