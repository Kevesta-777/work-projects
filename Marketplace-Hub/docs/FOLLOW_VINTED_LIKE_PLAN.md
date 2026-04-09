# Follow UX – Vinted-like (Plan)

## Goal
Users can see follower count but must be able to **follow** clearly. Make the follow action obvious and accessible, like Vinted.

## Current state
- **Business profile**: Follower count shown as a badge; Follow/Following button exists but **only for logged-in customers**. Guests see no follow action.
- Follow button sits in a row with Back and Share, so it can be missed.
- No follow CTA on product detail (only "View Shop" to profile).

## Requirements (clarified)
1. **Prominent follow** – Follow/heart visible near the top (next to name or under it), with follower count, not buried in a row of buttons.
2. **Guests** – Show a Follow button for everyone; when a guest clicks it, prompt "Log in to follow this shop" and send them to login (with return URL so they come back to the profile).
3. **Customers** – Keep current behaviour: one tap to follow/unfollow, heart filled when following.
4. **No new backend** – Use existing follow APIs; optional later: "My followed shops" page.

## Implementation

### 1. Business profile – Vinted-like block
- Add a **single prominent block** under the business name (or in the first card): **follower count + Follow button** together (e.g. "X followers" + heart "Follow" / "Following").
- Move the Follow/Following button out of the generic actions row (Back, Share) so it’s the primary social action.
- **Always show** a Follow button:
  - **Guest**: button label "Follow" → onClick → toast "Log in to follow this shop" + redirect to `/login?redirect=/business/{username}` (or current path).
  - **Customer**: existing logic (toggle follow, heart filled when following).
  - **Business owner viewing own profile**: hide Follow (already have "Back to dashboard").
  - **Admin**: optional – can show Follow for consistency or hide; either is fine.

### 2. Product detail – optional follow
- In the "Sold by" card, add a small **Follow** link/button next to "View Shop" (only if logged-in customer; guests see "Follow" that triggers login redirect). Keeps flow: see product → view shop → follow shop; or follow from product page.

### 3. Files to change
- `client/src/pages/business-profile.tsx`
  - Restructure the first card: name + category badges; then **follower count + Follow/Following** as the main CTA; then location, address; then Back (owner) and Share.
  - Add guest handling: Follow button visible for guests, onClick → toast + redirect to login with `?redirect=...`.
- `client/src/pages/product-detail.tsx`
  - In "Sold by" card: add a Follow/Following control (customer: toggle; guest: "Follow" → login redirect). Use business id/username for redirect after login.

### 4. Redirect after login
- Login page (and auth flow) should support `?redirect=/business/berrow` and send the user back there after successful login. If not already supported, add it in the client (e.g. read `redirect` from URL and use it after login).

### 5. Out of scope (for later)
- "My followed shops" page.
- Backend changes (APIs already exist).

## Success criteria
- On a business profile, every user sees a clear Follow action (guests get login prompt and redirect back).
- Follower count is next to the Follow button and visible.
- On product page, customer can follow the seller from the "Sold by" card; guest sees Follow and is sent to login with return URL.
