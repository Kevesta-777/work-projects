# Category Management Update Guide

## Overview

This document describes the comprehensive category system update for Localito Marketplace. The categories have been updated to better reflect the hyper-local, Independent-only click and collect marketplace focus.

## New Category List

The following 12 categories have been implemented:

1. **Food & Drink** - Restaurants, bakeries, cafés, takeaways, delis, butchers, greengrocers, specialty grocers, off‑licences
2. **Health & Beauty** - Pharmacies, barbers, salons, cosmetics, skincare, health foods
3. **Fashion & Accessories** - Clothing, shoes, vintage, jewellery, bags, streetwear
4. **Home & Living** - Homeware, furniture, kitchenware, decor, plants, DIY, hardware
5. **Electronics & Tech** - Phones, computers, audio, gaming, repairs
6. **Books, Music & Hobbies** - Bookshops, records, games/comics, arts & crafts, instruments
7. **Kids & Family** - Toys, baby stores, childrenswear, family gift shops
8. **Sports & Outdoors** - Sportswear, equipment, bikes, camping/outdoor
9. **Gifts, Flowers & Stationery** - Florists, gift shops, cards, stationery, party supplies
10. **Pets** - Pet shops, pet food, accessories, groomers
11. **Services** - Tailors, cobblers, dry cleaners, printing, key cutting, repairs
12. **Other** - Catch‑all if nothing fits; you can review and refine later

## Changes Made

### 1. Database Migration (`server/src/db/migrations.ts`)

Updated the default categories inserted during database initialization:
- Replaced old basic categories (Electronics, Clothing, etc.) with the new comprehensive list
- Each category includes a detailed description

### 2. Category Update Script (`server/scripts/update-categories.ts`)

Created a migration script to update existing databases:
- Updates existing categories with new descriptions
- Maps old category names to new ones:
  - "Food & Beverages" → "Food & Drink"
  - "Clothing" → "Fashion & Accessories"
  - "Home & Garden" → "Home & Living"
  - "Electronics" → "Electronics & Tech"
  - "Books" → "Books, Music & Hobbies"
  - "Toys & Games" → "Kids & Family"
- Deactivates old categories that don't have a mapping
- Updates products to use new category names

### 3. Frontend Category Lists

Updated hardcoded category lists in:
- `client/src/lib/product.ts` - Web client fallback categories
- `customer-app/lib/categories.ts` - Mobile app fallback categories

**Note:** These are fallback lists only. The applications should fetch categories from the API endpoint `/api/categories` which returns the database categories.

## Running the Update

### For New Databases

New databases will automatically get the updated categories when migrations run:
```bash
# The migration runs automatically on server start
npm run dev
```

### For Existing Databases

Run the update script to migrate existing databases:

```bash
cd server
npm run update-categories
```

Or directly:
```bash
cd server
tsx scripts/update-categories.ts
```

## What the Script Does

1. **Deactivates old categories** that aren't in the new list
2. **Updates existing categories** with new descriptions
3. **Creates new categories** that don't exist yet
4. **Maps old category names to new ones** and updates products accordingly
5. **Ensures all categories are active** and properly configured

## Admin Category Management

Admins can manage categories through the admin dashboard:
- Navigate to `/admin/categories`
- Create, edit, or delete categories
- Toggle active/inactive status
- All changes are reflected immediately in the API

## API Endpoints

### Public Endpoint
- `GET /api/categories` - Returns all active categories
  - Response: `{ success: true, data: Category[] }`
  - Categories are ordered alphabetically by name

### Admin Endpoints
- `GET /api/admin/categories` - List all categories (including inactive)
- `POST /api/admin/categories` - Create a new category
- `PUT /api/admin/categories/:id` - Update a category
- `DELETE /api/admin/categories/:id` - Delete a category

## Testing

After running the update:

1. **Verify categories in database:**
   ```sql
   SELECT name, description, is_active FROM categories ORDER BY name;
   ```

2. **Test API endpoint:**
   ```bash
   curl http://localhost:5000/api/categories
   ```

3. **Check admin UI:**
   - Login as admin
   - Navigate to `/admin/categories`
   - Verify all 12 categories are present
   - Verify descriptions are correct

4. **Test product assignment:**
   - Create/edit a product
   - Verify new categories appear in dropdown
   - Verify products with old categories were migrated

## Migration Notes

- **Product Migration:** Products with old category names are automatically updated to new names
- **No Data Loss:** Old categories are deactivated, not deleted, so historical data is preserved
- **Idempotent:** The script can be run multiple times safely
- **Backward Compatible:** The API handles both old and new category names during transition

## Rollback

If you need to rollback:

1. Reactivate old categories:
   ```sql
   UPDATE categories SET is_active = TRUE WHERE name IN ('Electronics', 'Clothing', ...);
   ```

2. Revert product categories if needed (check backup first)

3. Revert migration file if on a fresh database

## Next Steps

1. ✅ Run the update script on production database
2. ✅ Verify categories appear correctly in admin UI
3. ✅ Test product creation with new categories
4. ✅ Update any documentation that references old categories
5. ✅ Monitor for any issues with category assignments

## Support

If you encounter issues:
1. Check the server logs for migration errors
2. Verify database connection
3. Ensure you have admin privileges
4. Check that the categories table exists and has the correct schema
