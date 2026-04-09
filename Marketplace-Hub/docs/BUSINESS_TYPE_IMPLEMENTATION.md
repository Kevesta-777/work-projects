# Business Type Implementation Plan

**Created:** Jan 2026  
**Status:** In progress  
**Goal:** Add a proper "business type" (primary category) to business accounts and use it for marketplace filtering and display.

---

## 1. Requirements (agreed)

- **Source of options:** Use existing categories (Food & Drink, Fashion, etc.) as business types.
- **Cardinality:** Single primary type per business.
- **When to set:** Optional at signup; prompted in onboarding; editable in settings.
- **Existing businesses:** Backfill from most common product/service category.
- **Marketplace:** Filter listings by business's declared type (Option A).
- **Profile:** Show business type on public business profile (e.g. badge).

---

## 2. Database

- **Table:** `businesses`
- **New column:** `primary_category_id UUID NULL REFERENCES categories(id) ON DELETE SET NULL`
- **Migration:** Add column if not exists; no data backfill in migration (separate step/script).

---

## 3. Backend

### 3.1 Business profile & settings

- **GET `/api/business/settings`** (or profile): Include `primary_category_id` and `primary_category_name` (join `categories`).
- **PUT `/api/business/settings`**: Accept `primary_category_id` (optional UUID); validate against `categories.id`; update `businesses.primary_category_id`.

### 3.2 Products & services listing

- **GET `/api/products`**: Accept query `businessType` (category UUID). In productService, filter by `b.primary_category_id = $param` when provided.
- **GET `/api/services`**: Accept query `businessType` (category UUID). Add `AND b.primary_category_id = $param` when provided.

### 3.3 Public business profile

- **GET `/api/business/:businessId/public`**: Join `categories` and return `primary_category_id` and `primary_category_name` (or `business_type_name`) for display.

### 3.4 Backfill existing businesses

- One-time: For each business with products/services and no `primary_category_id`, set `primary_category_id` to the category ID corresponding to the most common product category name (or service category) for that business. Prefer product categories; if no products, use services.

---

## 4. Frontend

### 4.1 Onboarding (web & mobile)

- Add optional step or field: "Business type" = dropdown of categories (from `/api/categories`). Save with business details (e.g. same PUT as profile).

### 4.2 Business settings (web & mobile)

- Add "Business type" dropdown (same categories). Load current `primary_category_id`; on save, send `primary_category_id` in PUT.

### 4.3 Marketplace (search page)

- **Business type filter:** When user selects a type, call products/services APIs with `businessType=<category_id>`. Remove or repurpose the current "Business type" dropdown that only filtered by product category so the new filter is by business's declared type.

### 4.4 Business profile (public)

- Show business type as a badge or line (e.g. "Food & Drink • Manchester").

---

## 5. Implementation order

1. DB migration: add `primary_category_id` to `businesses`.
2. Backend: GET/PUT business settings (include primary category); products + services APIs accept `businessType`; public profile returns business type.
3. Backfill script or migration step: set `primary_category_id` from product/service categories.
4. Frontend: settings page (web) → onboarding (web) → marketplace filter → profile display; then mobile equivalents.

---

## 6. Files to touch

| Area        | File(s) |
|------------|---------|
| Migration  | `server/src/db/migrations.ts` |
| Routes     | `server/src/routes/index.ts` (business settings, products, services, public profile) |
| ProductService | `server/src/services/productService.ts` (businessType filter) |
| Web onboarding | `client/src/pages/business-onboarding.tsx` |
| Web settings   | `client/src/pages/business-settings.tsx` |
| Marketplace    | `client/src/pages/search.tsx` (businessType param, profile display) |
| Business profile | `client/src/pages/business-profile.tsx` or equivalent |
| Mobile          | `customer-app` onboarding + settings + profile if applicable |

---

## 7. Notes

- Business type is optional; `primary_category_id` can be NULL.
- Categories table already exists; no new reference data.
- Marketplace "Categories" filter (product-level) remains; "Business type" filter is by business's declared type.
