# Business Onboarding Flow

## Overview

The business onboarding flow guides new businesses through essential setup steps after signup, replacing the previous "land on empty dashboard" experience. This ensures businesses understand what to do first and provides a clear path to getting their shop ready to accept orders.

## Problem Solved

**Before:**
- Businesses landed on an empty dashboard after signup (Google or manual)
- Only had a skippable tour that pointed at areas but didn't guide completion
- No clear sequence or indication of what "done" looks like
- Confusion about what to do first

**After:**
- Guided 4-step onboarding wizard walks through setup
- Dashboard checklist shows incomplete tasks until all are done
- Clear progress indicator and structured workflow
- Works for both web and mobile

## Architecture

```
Business Signup → Onboarding Wizard → Dashboard (with Checklist if incomplete)

Onboarding Wizard Steps:
1. Business Details (required: name, postcode OR city)
2. Square Integration (optional)
3. Add Products (link to products page)
4. Set Up Payouts (link to Stripe onboarding)
```

## Implementation Details

### Database

**New Column:** `onboarding_completed_at` in `businesses` table
- Type: `TIMESTAMP`
- Nullable: Yes
- Purpose: Track when business completes onboarding wizard

### Backend API

**Endpoint: GET /api/business/onboarding-status**

Returns:
```json
{
  "success": true,
  "data": {
    "profileComplete": boolean,
    "squareConnected": boolean,
    "hasProducts": boolean,
    "stripeSetup": boolean,
    "onboardingCompletedAt": timestamp | null,
    "allComplete": boolean
  }
}
```

Logic:
- `profileComplete`: business has `business_name` AND (`postcode` OR `city`)
- `squareConnected`: has `square_access_token` AND `square_location_id`
- `hasProducts`: product count > 0
- `stripeSetup`: Stripe Connect `onboarding_completed` = true
- `allComplete`: profileComplete AND hasProducts AND stripeSetup

**Endpoint: POST /api/business/onboarding-complete**

Marks onboarding as complete by setting `onboarding_completed_at` to current timestamp.

### Web Implementation

**Files Created:**
- `client/src/pages/business-onboarding.tsx` - Onboarding wizard page
- `client/src/components/business/OnboardingChecklist.tsx` - Dashboard checklist component

**Files Modified:**
- `client/src/App.tsx` - Added `/business/onboarding` route
- `client/src/contexts/AuthContext.tsx` - Changed signup redirect to onboarding
- `client/src/pages/business-dashboard.tsx` - Added OnboardingChecklist component
- `server/src/routes/index.ts` - Google OAuth callback checks onboarding status

**Wizard Features:**
- Progress bar showing "Step X of 4"
- Each step has clear title, description, and action
- Can skip optional steps (Square)
- Can skip to next step if not ready (Products, Payouts)
- Final step redirects to dashboard
- Clears tour flag on completion

**Checklist Features:**
- Shows at top of dashboard if onboarding incomplete
- Can be dismissed (stored in localStorage)
- Each item links to relevant page
- Shows checkmarks for completed items
- Optional items marked as "(optional)"
- Alert if profile not complete

### Mobile Implementation

**Files Created:**
- `customer-app/app/business-onboarding/_layout.tsx` - Stack navigator
- `customer-app/app/business-onboarding/index.tsx` - Step 1: Business Details
- `customer-app/app/business-onboarding/square.tsx` - Step 2: Square Integration
- `customer-app/app/business-onboarding/products.tsx` - Step 3: Add Products
- `customer-app/app/business-onboarding/payouts.tsx` - Step 4: Payouts
- `customer-app/components/business/OnboardingChecklist.tsx` - Dashboard checklist

**Files Modified:**
- `customer-app/app/business-auth/signup.tsx` - Changed redirect to onboarding
- `customer-app/components/GoogleLoginButton.tsx` - Changed redirect to onboarding
- `customer-app/app/business-tabs/dashboard.tsx` - Added OnboardingChecklist

**Mobile-Specific Features:**
- Native navigation with back buttons
- Progress bars with visual feedback
- Optimized for touch/mobile UX
- AsyncStorage for dismissed state

## User Flows

### Manual Signup Flow

1. User fills signup form with business details
2. Submits and is logged in
3. **Redirected to `/business/onboarding`** (web) or `/business-onboarding` (mobile)
4. Goes through 4-step wizard
5. On completion, redirected to dashboard
6. If incomplete, dashboard shows checklist

### Google OAuth Signup Flow

1. User clicks "Sign up with Google"
2. Completes Google OAuth
3. Backend checks if business has `onboarding_completed_at`
4. **If null:** Redirected to onboarding wizard
5. **If set:** Redirected to dashboard
6. Same wizard and checklist flow as manual

### Returning User Flow

1. User logs in (manual or Google)
2. Backend checks `onboarding_completed_at`
3. **If completed:** Goes to dashboard (no checklist)
4. **If incomplete:** Goes to onboarding OR dashboard with checklist
5. User can dismiss checklist but tasks remain until complete

## Testing Checklist

### Web Testing

- [ ] Manual signup redirects to onboarding
- [ ] Google signup redirects to onboarding
- [ ] Can complete all 4 steps
- [ ] Can skip optional steps (Square)
- [ ] Can skip products/payouts and return later
- [ ] Progress bar updates correctly
- [ ] Completing wizard marks onboarding complete
- [ ] Dashboard shows checklist if incomplete
- [ ] Dashboard hides checklist if complete
- [ ] Checklist items link to correct pages
- [ ] Checklist can be dismissed
- [ ] Returning user with completed onboarding goes to dashboard
- [ ] Returning user with incomplete onboarding shows checklist

### Mobile Testing

- [ ] Manual signup redirects to onboarding
- [ ] Google signup redirects to onboarding
- [ ] Can navigate through all 4 steps
- [ ] Back navigation works correctly
- [ ] Can skip Square step
- [ ] Products step can link to products page
- [ ] Payouts step can link to payouts page
- [ ] Final step redirects to dashboard
- [ ] Dashboard shows checklist if incomplete
- [ ] Dashboard hides checklist if complete
- [ ] Checklist items navigate correctly
- [ ] Checklist dismisses and persists state

## Maintenance Notes

### Adding New Onboarding Steps

1. Update `onboarding-status` endpoint to include new check
2. Add new step to wizard (web: `business-onboarding.tsx`, mobile: new file in `business-onboarding/`)
3. Add new item to checklist components
4. Update progress calculation (totalSteps)
5. Update documentation

### Modifying Required Steps

Currently required steps: Profile, Products, Payouts
Optional step: Square

To make a step required:
1. Update `allComplete` logic in `onboarding-status` endpoint
2. Update validation in wizard
3. Update checklist to not mark as optional

### Troubleshooting

**Issue:** Existing businesses see onboarding wizard
**Fix:** Run migration to add `onboarding_completed_at` column, then manually set timestamp for existing businesses:
```sql
UPDATE businesses 
SET onboarding_completed_at = CURRENT_TIMESTAMP 
WHERE onboarding_completed_at IS NULL;
```

**Issue:** Checklist doesn't disappear after completion
**Fix:** Clear localStorage/AsyncStorage: `localito_checklist_dismissed` and reload

**Issue:** Google OAuth doesn't redirect to onboarding
**Fix:** Check `FRONTEND_URL` environment variable and Google callback logic in `server/src/routes/index.ts`

## Related Files

### Backend
- `server/src/db/migrations.ts` - Database schema
- `server/src/routes/index.ts` - API endpoints and Google OAuth

### Web
- `client/src/pages/business-onboarding.tsx` - Main wizard
- `client/src/components/business/OnboardingChecklist.tsx` - Dashboard checklist
- `client/src/contexts/AuthContext.tsx` - Signup redirect logic
- `client/src/App.tsx` - Route configuration

### Mobile
- `customer-app/app/business-onboarding/` - Wizard screens
- `customer-app/components/business/OnboardingChecklist.tsx` - Dashboard checklist
- `customer-app/app/business-auth/signup.tsx` - Signup redirect
- `customer-app/components/GoogleLoginButton.tsx` - Google signup redirect

## Future Enhancements

- [ ] Track individual step completion timestamps
- [ ] Analytics on which steps users skip most
- [ ] A/B test different onboarding flows
- [ ] Video tutorials for each step
- [ ] Personalized onboarding based on business type
- [ ] Reminder emails for incomplete onboarding
- [ ] Admin dashboard to view business onboarding status
