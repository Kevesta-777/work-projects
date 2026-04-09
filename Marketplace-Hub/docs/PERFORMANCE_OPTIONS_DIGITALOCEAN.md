# If the marketplace or API is slow again

Short guide for future developers when list/marketplace load times are high. **Target: first load (cold) &lt; 3 seconds** for both products and services.

## What we already did

- **List cache:** `GET /products` and `GET /services` responses are cached in memory for 60s (see `server/src/middleware/listCache.ts`). First request hits the DB; repeat requests with the same params are served from cache in milliseconds.
- **No EPOS sync on public list:** Public product list uses `skipEposSync: true` so we don’t call Square/Shopify on every request.
- **List images:** List endpoints return only the first image as a URL (or `/api/products/:id/image/0` / `/api/services/:id/image/0`), not full base64. Image bytes are served by those endpoints on demand.
- **Indexes:** `products(is_approved, created_at DESC)` and `services(is_approved, created_at DESC)` speed up list queries.
- **Cold load &lt; 3s:** Products: parallel count + data query; fast count for simple list (no filters); narrow SELECT for simple list (only `(p.images)[1]` instead of full array). Services: default `LIMIT 50` (capped 100); narrow SELECT with `(s.images)[1] as first_image` so the DB doesn’t return full image arrays.
- **Search (marketplace/Android):** Search-only requests use a narrow SELECT (first image only) and parallel count+data. List cache is keyed by `search` so repeat searches are fast. **ILIKE** on product/service name/description is sped up by **pg_trgm** GIN indexes (see below). Android app debounces search input (400 ms) so we don’t hit the API on every keystroke.

### Search indexes (pg_trgm) on DigitalOcean

If **search is still slow** on the API (e.g. Android marketplace), enable trigram indexes so `ILIKE '%term%'` can use an index:

1. **Managed PostgreSQL:** In the DigitalOcean dashboard, open your database cluster → **Settings** → **Database configuration** (or **Extensions**). Enable the **pg_trgm** extension if it’s not already enabled.
2. **Run the index script on the server** (from the backend repo root, with `.env` pointing at production DB):
   ```bash
   cd /path/to/backend
   node scripts/create-search-indexes.cjs
   ```
   This creates GIN indexes on `products(name)`, `products(description)`, `services(name)`, `services(description)`. Migrations also run this when possible; if the extension isn’t enabled, the script will fail until pg_trgm is enabled.

## If it’s slow again: what to check

1. **Cache in use?** Confirm the app is using the routes that call `getCachedList` / `setCachedList`. If you deploy a different codebase (e.g. another repo) to the same server, the cache may be missing there—re‑apply or port the list cache (see `listCache.ts` and how it’s used in the products and services routes).
2. **DB vs cache:** First request after a restart will always hit the DB (cold). If *every* request is slow, the cache isn’t being used or the cache key doesn’t match (e.g. different query params).
3. **Database location:** If the DB is not on the same droplet, put it in the **same DigitalOcean region** (and VPC if Managed DB). Use the **private** connection string. [DO: same region](https://docs.digitalocean.com/products/databases/postgresql/concepts/best-practices/).
4. **Heavy list payloads:** Ensure list responses never return full base64 images; keep first-image-as-URL and the `/api/.../image/0` pattern. If you add new list endpoints, apply the same idea.
5. **Optional next steps:** Add Redis for cache (if you run multiple app instances), move images to DigitalOcean Spaces + CDN, add skeleton loaders on the frontend so slow first load feels better.

## Quick reference

- List cache: `server/src/middleware/listCache.ts` (60s TTL, keyed by query params).
- Products list cache: used in `GET /products` (see routes: `getCachedList("products", ...)`, `setCachedList("products", ...)`).
- Services list cache: used in `GET /services` (same pattern with `"services"`).
- Live server: backend runs on the droplet (e.g. PM2); patches were applied there for cache, image endpoints, and list image URLs. If you deploy from this repo, ensure those changes are present on the server or re-apply them.
