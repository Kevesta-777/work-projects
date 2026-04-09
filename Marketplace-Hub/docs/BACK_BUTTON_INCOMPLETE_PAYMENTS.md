# Back Button Logic & Incomplete Payments - BMAD Analysis

## Problem (B - Business Goal)
**User Pain Points:**
1. Users can navigate away from checkout, leaving incomplete orders in `awaiting_payment` status
2. No way to easily retry failed/incomplete payments
3. Old incomplete orders clutter the system
4. No warning when leaving checkout with pending orders

**Business Impact:**
- Abandoned orders consume database resources
- Confusion for customers (see incomplete orders)
- Lost revenue from incomplete checkouts
- Poor UX when users accidentally leave checkout

## Model (M - Current State)

### Current Behavior:
1. **Checkout Flow:**
   - User clicks "Place order" → Orders created with `status = 'awaiting_payment'`
   - User redirected to Stripe checkout
   - If user clicks back → Returns to checkout page (no cleanup)
   - If payment canceled → Redirects to `/checkout?canceled=true` (shows toast)

2. **Incomplete Orders:**
   - Orders remain in `awaiting_payment` status indefinitely
   - No automatic cleanup
   - Users can retry via `/orders/:id/retry-payment` endpoint
   - But no UI to easily access this

3. **Back Button:**
   - No warning when leaving checkout
   - No cleanup of pending orders
   - No tracking of "orders in progress"

### Database State:
- Orders table: `status` field can be `'awaiting_payment'`
- `stripe_session_id` stored when checkout session created
- No automatic expiration/cleanup

## Actions (A - What We'll Do)

### Phase 1: Back Button Logic (Frontend)
1. **Track Order Creation State:**
   - Store order IDs in sessionStorage when orders created
   - Track if user is "in checkout flow"

2. **BeforeUnload Warning:**
   - Warn user if they try to leave with pending orders
   - Option to cancel orders or continue

3. **Back Button Handler:**
   - Detect browser back button
   - Show confirmation dialog
   - Option to cancel incomplete orders

### Phase 2: Incomplete Payment Cleanup (Backend)
1. **Cancel Incomplete Orders Endpoint:**
   - `POST /orders/cancel-incomplete` - Cancel user's incomplete orders
   - Clean up Stripe sessions
   - Release locked booking slots (for services)

2. **Auto-Cleanup Job (Future):**
   - Cron job to cancel orders >24 hours old with `awaiting_payment`
   - Or manual endpoint for admins

3. **Retry Payment UI:**
   - Show incomplete orders in order history
   - "Retry Payment" button
   - Direct to Stripe checkout

## Decisions (D - Why This Approach)

### Option A: Aggressive Cleanup (Rejected)
- Auto-cancel orders after 1 hour
- ❌ Too aggressive - users might still be paying
- ❌ Could cancel legitimate slow payments

### Option B: Manual Cleanup Only (Rejected)
- Only manual cancellation
- ❌ Users forget to cancel
- ❌ Database clutter

### Option C: User-Controlled + Auto-Cleanup (Chosen) ✅
- User can cancel when leaving checkout
- Auto-cleanup after 24 hours (reasonable window)
- Clear UI for retry payment
- ✅ Best UX - user in control, but system stays clean

## Acceptance Criteria (BMAD)

### AC1: Back Button Warning
- **Given** user has created orders but not completed payment
- **When** user clicks browser back button or tries to leave checkout
- **Then** show confirmation dialog
- **And** offer options: "Cancel Orders" or "Continue to Payment"

### AC2: Cancel Incomplete Orders
- **Given** user chooses to cancel incomplete orders
- **When** cancellation is confirmed
- **Then** orders are set to `status = 'cancelled'`
- **And** Stripe sessions are expired/cleaned up
- **And** locked booking slots are released (for services)
- **And** user is redirected to cart

### AC3: Incomplete Orders Display
- **Given** user has orders with `status = 'awaiting_payment'`
- **When** user views order history
- **Then** incomplete orders are shown with "Retry Payment" button
- **And** orders older than 24 hours are auto-cancelled

### AC4: Retry Payment Flow
- **Given** user clicks "Retry Payment" on incomplete order
- **When** retry is initiated
- **Then** new Stripe checkout session is created
- **And** user is redirected to Stripe checkout
- **And** old session is cleaned up

### AC5: Auto-Cleanup (Future)
- **Given** order has been `awaiting_payment` for >24 hours
- **When** cleanup job runs
- **Then** order is set to `status = 'cancelled'`
- **And** Stripe session is expired
- **And** booking slots are released

## Implementation Plan

### Step 1: Backend - Cancel Incomplete Orders Endpoint
- Create `POST /orders/cancel-incomplete`
- Cancel all user's `awaiting_payment` orders
- Clean up Stripe sessions
- Release booking slots

### Step 2: Frontend - Back Button Handler
- Track order creation in sessionStorage
- Add `beforeunload` event listener
- Add back button detection
- Show confirmation dialog

### Step 3: Frontend - Incomplete Orders UI
- Update orders page to show incomplete orders
- Add "Retry Payment" button
- Link to retry endpoint

### Step 4: Backend - Auto-Cleanup (Future)
- Create cleanup endpoint or cron job
- Cancel orders >24 hours old

## Status: 🚧 IN PROGRESS
