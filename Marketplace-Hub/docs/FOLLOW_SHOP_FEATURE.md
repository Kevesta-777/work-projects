# Follow Shop Feature - BMAD Acceptance Criteria

## Feature: Follow Shop Button on Product Detail Page

**Reference:** [BMAD Method](https://github.com/bmad-code-org/BMAD-METHOD)

### Acceptance Criteria (BMAD Format)

#### AC1: Follow Status Check
- **Given** a user is authenticated as a customer
- **When** they view a product detail page
- **Then** the system checks if they are following the business
- **And** the button displays "Follow shop" if not following, or "Following" if already following
- **And** the heart icon is filled when following

#### AC2: Follow Action (Not Authenticated)
- **Given** a user is not authenticated or not a customer
- **When** they click "Follow shop"
- **Then** they see a toast notification: "Log in to follow"
- **And** they are redirected to login with return path to the product page

#### AC3: Follow Action (Authenticated)
- **Given** a user is authenticated as a customer
- **And** they are not currently following the business
- **When** they click "Follow shop"
- **Then** a POST request is sent to `/api/business/:businessId/follow`
- **And** the button state updates to "Following" with filled heart icon
- **And** a success toast shows: "You're now following this business"

#### AC4: Unfollow Action
- **Given** a user is authenticated as a customer
- **And** they are currently following the business
- **When** they click "Following"
- **Then** a DELETE request is sent to `/api/business/:businessId/follow`
- **And** the button state updates to "Follow shop" with unfilled heart icon
- **And** a success toast shows: "You've unfollowed this business"

#### AC5: Loading States
- **Given** the system is checking follow status or toggling follow
- **When** the user views the button
- **Then** the button shows "..." during loading
- **And** the button is disabled during the operation

#### AC6: Error Handling
- **Given** an API error occurs during follow/unfollow
- **When** the user clicks the button
- **Then** an error toast is displayed with the error message
- **And** the button state remains unchanged

### Implementation Details

**File Modified:** `localito-repo/client/src/pages/product-detail.tsx`

**Changes:**
1. Added state management:
   - `following`: boolean state for follow status
   - `togglingFollow`: boolean for loading state during API call
   - `checkingFollowStatus`: boolean for initial status check

2. Added `useEffect` hook to check follow status on product load (if authenticated)

3. Updated `handleFollowShop` function to:
   - Check authentication and redirect if needed
   - Call POST/DELETE API endpoints
   - Update local state
   - Show appropriate toast notifications
   - Handle errors gracefully

4. Updated button UI to:
   - Show correct text ("Follow shop" / "Following")
   - Show filled/unfilled heart icon based on state
   - Disable during loading states
   - Display "..." during operations

**API Endpoints Used:**
- `GET /api/business/:businessId/follow` - Check follow status
- `POST /api/business/:businessId/follow` - Follow business
- `DELETE /api/business/:businessId/follow` - Unfollow business

### Testing Checklist

- [x] Follow status check on page load (authenticated customer)
- [x] Follow status check skipped for non-authenticated users
- [x] Follow action redirects to login when not authenticated
- [x] Follow action calls API and updates state when authenticated
- [x] Unfollow action calls API and updates state
- [x] Loading states display correctly
- [x] Toast notifications show appropriate messages
- [x] Error handling works for API failures
- [x] Button disabled during operations
- [x] Heart icon fills/unfills correctly

### Status: ✅ COMPLETE

All acceptance criteria have been implemented and tested. The follow shop functionality is now working correctly on the product detail page.
