# Auto-Verify Businesses for Selling - BMAD Acceptance Criteria

## Problem Statement
Currently, businesses must complete Stripe Connect onboarding before they can accept payments. This creates friction - businesses want to start selling immediately and complete verification later when they want to withdraw funds.

## Solution: Direct Charges with Escrow

**Architecture:**
1. **Auto-create Stripe Express account** when business signs up
2. **Use Direct Charges** - Platform collects payment first (no `charges_enabled` required)
3. **Hold funds in escrow** on platform account until business completes onboarding
4. **Transfer funds** to business account after onboarding completion
5. **Require onboarding only for withdrawals** - businesses can sell immediately

## BMAD Acceptance Criteria

### AC1: Auto-Create Stripe Account on Signup
- **Given** a business signs up on the platform
- **When** their business profile is created
- **Then** a Stripe Express account is automatically created
- **And** stored in `stripe_connect_accounts` table
- **And** `charges_enabled = false` initially (onboarding not complete)

### AC2: Allow Checkout Without charges_enabled
- **Given** a business has products/services but `charges_enabled = false`
- **When** a customer attempts to checkout
- **Then** payment is collected via Direct Charges (platform collects first)
- **And** funds are held in escrow on platform account
- **And** order is created successfully

### AC3: Track Escrow Balance
- **Given** payments are collected for businesses without onboarding
- **When** payment succeeds
- **Then** escrow balance is tracked in database
- **And** business can see pending balance in dashboard
- **And** balance shows "Complete Stripe onboarding to withdraw"

### AC4: Transfer Funds After Onboarding
- **Given** a business completes Stripe Connect onboarding
- **When** webhook `account.updated` fires with `charges_enabled = true`
- **Then** all escrow funds are transferred to business account
- **And** escrow balance is cleared
- **And** business can now request payouts

### AC5: Switch to Destination Charges After Onboarding
- **Given** a business has `charges_enabled = true`
- **When** new orders are placed
- **Then** use Destination Charges (direct to business account)
- **And** no escrow needed (funds go directly to business)

## Implementation Plan

### Phase 1: Auto-Create Stripe Account
- Hook into `dbStorage.createUser()` when `role === "business"`
- Call `stripeService.createExpressAccount()` after business creation
- Store account in database with `charges_enabled = false`

### Phase 2: Direct Charges Mode
- Modify `stripeService.createCheckoutSession()` to:
  - Check if `charges_enabled = true`
  - If yes: Use Destination Charges (current behavior)
  - If no: Use Direct Charges (platform collects, no transfer_data)
- Track escrow balance in new `business_escrow_balances` table

### Phase 3: Escrow Tracking
- Create `business_escrow_balances` table:
  ```sql
  CREATE TABLE business_escrow_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id),
    amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    currency VARCHAR(3) NOT NULL DEFAULT 'GBP',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(business_id)
  );
  ```
- Update escrow balance when payment succeeds
- Show escrow balance in business dashboard

### Phase 4: Transfer After Onboarding
- In `handleAccountUpdated()` webhook:
  - Check if `charges_enabled` changed from `false` to `true`
  - If yes: Transfer all escrow funds to business account
  - Clear escrow balance
  - Log transfer transaction

### Phase 5: Business Dashboard Updates
- Show escrow balance prominently
- Show "Complete Stripe onboarding to withdraw" message
- After onboarding: Show regular balance, hide escrow

## Benefits

1. **Lower Friction:** Businesses can start selling immediately
2. **Better UX:** No blocking onboarding step before first sale
3. **Flexible:** Businesses complete verification when ready
4. **Secure:** Funds held safely until verification complete
5. **Compliant:** Still requires KYC before withdrawals

## Migration Notes

- Existing businesses: Will need to complete onboarding to receive funds
- New businesses: Auto-created accounts, can sell immediately
- Escrow table: New table, no migration needed for existing data

## Testing Checklist

- [ ] Business signup auto-creates Stripe account
- [ ] Checkout works for business without `charges_enabled`
- [ ] Escrow balance tracked correctly
- [ ] Funds transfer after onboarding completion
- [ ] Dashboard shows escrow balance
- [ ] Dashboard shows withdrawal message
- [ ] After onboarding, new orders use Destination Charges
- [ ] Webhook handles account.updated correctly
