# Cloudinary setup (optional – for faster, higher-res images)

Cloudinary is an official image CDN that delivers optimized, high-resolution images faster than serving from your API.

## Current state (without Cloudinary)

- **Existing images** (base64 in DB): Served at 1200px max via `?w=1200` – ~100–200KB instead of 3MB. Detail pages load faster.
- **List thumbnails**: 300px via `?thumb=1`.
- **Uploads**: Saved to `public/uploads/` on the server.

## Enabling Cloudinary

1. Sign up at [cloudinary.com](https://cloudinary.com) (free tier: 25 credits/month).
2. In Dashboard → Settings → API Keys, copy `Cloud name`, `API Key`, `API Secret`.
3. Add to your server `.env`:

   ```
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   ```

4. Restart the backend. New uploads will go to Cloudinary.

## What changes

- **New uploads**: Stored on Cloudinary CDN; URLs like `https://res.cloudinary.com/xxx/image/upload/...`.
- **Display**: Frontend applies transforms (e.g. `w_1200,f_auto,q_auto`) for optimized delivery.
- **Existing images**: Unchanged; still served from your API with `?w=1200`.

## Migration (optional)

To move existing base64 images to Cloudinary, run a one-time script that:

1. Fetches products/services with base64 images.
2. Uploads each to Cloudinary.
3. Updates the DB with the new URL.

Ask your developer to create this migration script when needed.
