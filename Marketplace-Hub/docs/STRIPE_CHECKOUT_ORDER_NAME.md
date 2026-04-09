# Fix: Stripe Checkout Shows Order Name Instead of Order ID

## Problem (B - Business Goal)
Stripe checkout page was showing order ID (`Order 7a3a42e3-a75d-4c07-90f6-d36b52192591`) instead of user-friendly order name with product/service names.

## Model (M - Current State)
**Issue:** 
- Checkout session used `name: Order ${orderId}` 
- Description showed `Payment for order ${orderId}`
- Not user-friendly - customers see UUIDs instead of what they're buying

**Affected Functions:**
- `createCheckoutSession()` - Web checkout
- `createPaymentIntent()` - Mobile checkout

## Actions (A - What We Did)
**Fix:** Fetch order details and build user-friendly names

**Implementation:**
1. Query order details (business name, products, services)
2. Build descriptive name: `Order from [Business Name]: [Product 1], [Product 2], ...`
3. Handle multiple items (show first 3, then "and X more items")
4. Apply to both Destination Charges and Direct Charges (escrow) modes

**Code Changes:**
- `localito-repo/server/src/services/stripeService.ts`
  - `createCheckoutSession()` - Added order details query, builds `orderName` and `orderDescription`
  - `createPaymentIntent()` - Same logic for mobile payments

**Example Output:**
- Before: `Order 7a3a42e3-a75d-4c07-90f6-d36b52192591`
- After: `Order from trst: Product Name 1, Product Name 2, Product Name 3`

## Decisions (D - Why This Approach)
**Chosen Approach:**
- ✅ Shows business name (builds trust)
- ✅ Shows product/service names (clear what customer is buying)
- ✅ Handles multiple items gracefully (first 3 + count)
- ✅ Works for both products and services
- ✅ Consistent across web and mobile

**Alternative (Simpler):**
- ❌ Just show business name - less informative
- ❌ Show all items - could be too long for Stripe UI

## Acceptance Criteria (BMAD)

### AC1: User-Friendly Order Names
- **Given** a customer checks out with products/services
- **When** Stripe checkout page loads
- **Then** order name shows "Order from [Business Name]: [Item Names]"
- **And** description is clear and informative

### AC2: Multiple Items Handling
- **Given** order has more than 3 items
- **When** checkout session is created
- **Then** shows first 3 item names
- **And** includes "and X more items" if applicable

### AC3: Products and Services
- **Given** order contains both products and services
- **When** checkout session is created
- **Then** both product and service names are included
- **And** names are properly formatted

### AC4: Escrow Mode Description
- **Given** business has `charges_enabled = false`
- **When** checkout session is created
- **Then** description includes "(funds held until business completes verification)"
- **And** order name still shows business and items

## Testing Checklist

- [x] Update `createCheckoutSession()` to fetch order details
- [x] Update `createPaymentIntent()` for mobile
- [x] Fix SQL query (use `osi.id` instead of `osi.created_at`)
- [ ] Test checkout with single product
- [ ] Test checkout with multiple products
- [ ] Test checkout with services
- [ ] Test checkout with products + services
- [ ] Test checkout with >3 items
- [ ] Verify Stripe checkout page shows correct name

## Status: ✅ IMPLEMENTED

**Next Steps:**
1. Test checkout flow to verify order names display correctly
2. Verify both web (checkout session) and mobile (payment intent) work
3. Check Stripe dashboard to confirm metadata is correct
