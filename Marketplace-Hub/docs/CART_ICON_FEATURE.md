# Cart Icon Feature - BMAD Acceptance Criteria

## Feature: Shopping Cart Icon in Navigation Bar

**Reference:** [BMAD Method](https://github.com/bmad-code-org/BMAD-METHOD)

### Problem Statement
Users could add items to cart but had no visible way to access their cart or proceed to checkout. The cart icon was missing from the navigation bar, creating a critical UX gap.

### Acceptance Criteria (BMAD Format)

#### AC1: Cart Icon Visibility (Desktop)
- **Given** a user is authenticated as a customer
- **When** they view any page with the navbar
- **Then** a shopping cart icon is visible in the top navigation bar
- **And** the icon is positioned before the user avatar/menu
- **And** the icon is clickable and links to `/cart`

#### AC2: Cart Item Count Badge
- **Given** a customer has items in their cart (products or services)
- **When** they view the navbar
- **Then** a badge displays the total item count (sum of all quantities)
- **And** the badge shows "99+" if count exceeds 99
- **And** the badge is positioned at the top-right of the cart icon
- **And** the badge has primary color styling for visibility

#### AC3: Cart Icon Visibility (Mobile)
- **Given** a customer is on mobile view
- **When** they open the mobile menu
- **Then** a "Cart" menu item is visible with shopping cart icon
- **And** the cart count is displayed next to the text (e.g., "Cart (3)")
- **And** clicking it navigates to `/cart` and closes the menu

#### AC4: Cart Count Calculation
- **Given** a customer has items in cart
- **When** the navbar loads
- **Then** the system fetches both product cart items and service cart items
- **And** the total count sums all quantities from both sources
- **And** the count updates when authentication state changes

#### AC5: Cart Icon Hidden for Non-Customers
- **Given** a user is not authenticated or is a business/admin
- **When** they view the navbar
- **Then** the cart icon is not displayed
- **And** cart count is set to 0

### Implementation Details

**File Modified:** `localito-repo/client/src/components/layout/Navbar.tsx`

**Changes:**

1. **Imports Added:**
   - `ShoppingCart` icon from `lucide-react`
   - `Badge` component from UI library

2. **State Management:**
   - Added `cartItemCount` state to track total items
   - Initialized to 0

3. **Cart Count Fetching:**
   - Created `fetchCartCount()` function that:
     - Fetches both `/api/cart` (products) and `/api/cart/services` (services)
     - Sums quantities from both arrays
     - Updates `cartItemCount` state
   - Called in `useEffect` when user is authenticated customer

4. **Desktop Cart Icon:**
   - Added cart icon button before user dropdown menu
   - Shows badge with count when `cartItemCount > 0`
   - Badge displays "99+" for counts over 99
   - Links to `/cart` page

5. **Mobile Cart Menu Item:**
   - Added "Cart" link in mobile menu for customers
   - Displays icon with count badge
   - Shows count in text format: "Cart (3)"
   - Closes menu on click

**API Endpoints Used:**
- `GET /api/cart` - Get product cart items
- `GET /api/cart/services` - Get service cart items

### UX Flow (BMAD User Journey)

**Scenario: Customer adds item to cart**

1. **Given** Customer is browsing products
2. **When** They click "Add to Cart" on a product
3. **Then** Item is added to cart (server-side)
4. **And** Cart icon badge updates to show new count
5. **When** They click the cart icon
6. **Then** They navigate to `/cart` page
7. **And** They can review items and proceed to checkout

**Scenario: Guest adds item, then signs up**

1. **Given** Guest clicks "Add to Cart"
2. **When** They are redirected to login/signup
3. **And** They complete authentication
4. **Then** Cart icon appears in navbar
5. **And** Cart count reflects items added before login
6. **When** They click cart icon
7. **Then** They see their cart with all items

### Visual Design

- **Icon:** ShoppingCart from lucide-react (standard e-commerce icon)
- **Badge:** Primary color, positioned top-right, circular
- **Size:** Icon matches other navbar icons (h-5 w-5)
- **Position:** Between navigation links and user menu
- **Mobile:** Full-width menu item with icon and text

### Testing Checklist

- [x] Cart icon visible for authenticated customers
- [x] Cart icon hidden for guests, businesses, admins
- [x] Badge displays correct count (products + services)
- [x] Badge shows "99+" for large counts
- [x] Icon links to `/cart` page
- [x] Mobile menu shows cart option
- [x] Count updates after authentication
- [x] Count reflects actual cart contents

### Status: ✅ COMPLETE

The cart icon is now visible in the navbar for customers, with a badge showing item count. Users can easily access their cart and proceed to checkout.

### Future Enhancements (Optional)

- Real-time cart count updates (polling or WebSocket)
- Cart icon animation when item is added
- Cart preview dropdown on hover (desktop)
- Persist cart count in localStorage for faster initial display
