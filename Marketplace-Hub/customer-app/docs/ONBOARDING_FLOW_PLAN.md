# Mobile App Onboarding Flow - Implementation Plan

**Date:** February 2026  
**Status:** Ready for implementation  
**Platforms:** iOS & Android (React Native / Expo)

---

## Overview

Replace the current direct-to-home flow with a proper onboarding experience where new users must create an account before accessing the marketplace. Users choose their role upfront, which streamlines signup.

---

## Current Flow (Before)

```
App Launch → /tabs (Home) → Can browse without account
                         → Auth screens scattered (login/signup separate for customer/business)
```

## New Flow (After)

```
App Launch → Check Auth
              ├─ Authenticated? → Role-based redirect
              │                   ├─ Customer → /tabs
              │                   └─ Business → /business-tabs/dashboard
              │
              └─ Not Authenticated → /welcome (Role Selection)
                                     ├─ "I'm a Customer" → /auth/signup
                                     ├─ "I'm a Business (Products)" → /business-auth/signup?type=product
                                     ├─ "I'm a Business (Services)" → /business-auth/signup?type=service
                                     └─ "Already have an account?" → /login-select
```

---

## Screens to Create/Modify

### 1. NEW: Welcome Screen (`/app/welcome.tsx`)

**Purpose:** Role selection for new users

**Design:**
- Localito logo (centered, top)
- Headline: "Welcome to Localito"
- Subheadline: "Discover independent businesses in your city"
- Three role cards (vertical stack):

| Card | Title | Subtitle | Icon | Destination |
|------|-------|----------|------|-------------|
| 1 | I'm a Customer | Shop local products & book services | `shopping-bag` | `/auth/signup` |
| 2 | I sell Products | Retail, food & drink, handmade goods | `storefront` | `/business-auth/signup?type=product` |
| 3 | I offer Services | Cleaning, beauty, repairs, fitness | `briefcase` | `/business-auth/signup?type=service` |

- Link at bottom: "Already have an account? **Sign In**" → `/login-select`

**Styling:** Match existing screens (Colors, Typography, Spacing from `constants/colors.ts`)

---

### 2. NEW: Login Selection Screen (`/app/login-select.tsx`)

**Purpose:** Let returning users choose login type

**Design:**
- Localito logo
- Headline: "Welcome Back"
- Subheadline: "Sign in to your account"
- Two buttons:
  - "Sign in as Customer" → `/auth/login`
  - "Sign in as Business" → `/business-auth/login`
- Google Sign In button (below, handles both customer & business via backend detection)
- Link: "Don't have an account? **Sign Up**" → `/welcome`

---

### 3. MODIFY: Index Screen (`/app/index.tsx`)

**Current:** Always redirects to `/tabs`

**New Logic:**
```typescript
export default function Index() {
  const { user, loading } = useAuth();
  
  if (loading) {
    return <LoadingScreen />;
  }
  
  if (user) {
    // Authenticated - redirect based on role
    if (user.role === 'business') {
      return <Redirect href="/business-tabs/dashboard" />;
    }
    return <Redirect href="/tabs" />;
  }
  
  // Not authenticated - show welcome/role selection
  return <Redirect href="/welcome" />;
}
```

---

### 4. MODIFY: Business Signup (`/app/business-auth/signup.tsx`)

**Changes:**
- Accept `type` query param (`product` or `service`)
- Pre-select business type radio button based on param
- If param present, collapse/hide the "What type of business?" section (or show it pre-filled)

---

### 5. MODIFY: Customer Signup (`/app/auth/signup.tsx`)

**Changes:**
- Remove "Are you a business? Business Signup" link (they'll go back to welcome)
- Update "Already have an account?" link behavior if needed

---

### 6. MODIFY: Root Layout (`/app/_layout.tsx`)

**Changes:**
- Add the new screens to the Stack:
  ```tsx
  <Stack.Screen name="welcome" options={{ headerShown: false }} />
  <Stack.Screen name="login-select" options={{ headerShown: false }} />
  ```

---

## File Changes Summary

| File | Action | Description |
|------|--------|-------------|
| `app/welcome.tsx` | **CREATE** | Role selection screen with 3 cards |
| `app/login-select.tsx` | **CREATE** | Login type selection for returning users |
| `app/index.tsx` | **MODIFY** | Auth check + conditional redirect |
| `app/_layout.tsx` | **MODIFY** | Add new screens to Stack |
| `app/business-auth/signup.tsx` | **MODIFY** | Accept & use `type` query param |
| `app/auth/signup.tsx` | **MODIFY** | Minor link updates |
| `app/auth/login.tsx` | **MODIFY** | Minor link updates |
| `app/business-auth/login.tsx` | **MODIFY** | Minor link updates |

---

## UI Components

### Role Card Component (for Welcome screen)

```tsx
interface RoleCardProps {
  icon: string;
  title: string;
  subtitle: string;
  onPress: () => void;
}

// Card styling:
// - White background (Colors.card)
// - Border (Colors.border)
// - Rounded corners (BorderRadius.lg)
// - Padding (Spacing.lg)
// - Icon on left, text on right
// - Chevron on far right
// - Touch feedback (slight scale or opacity)
```

---

## Navigation Flow Diagram

```
                    ┌─────────────────┐
                    │   App Launch    │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │  Check Auth     │
                    │  (loading...)   │
                    └────────┬────────┘
                             │
              ┌──────────────┴──────────────┐
              │                             │
     ┌────────▼────────┐          ┌────────▼────────┐
     │  Authenticated  │          │ Not Authenticated│
     └────────┬────────┘          └────────┬────────┘
              │                             │
    ┌─────────┴─────────┐          ┌───────▼───────┐
    │                   │          │   /welcome    │
┌───▼────┐      ┌───────▼───────┐  │ (Role Select) │
│Customer│      │   Business    │  └───────┬───────┘
│ /tabs  │      │/business-tabs │          │
└────────┘      └───────────────┘   ┌──────┴──────────────────┐
                                    │          │              │
                            ┌───────▼──┐ ┌─────▼────┐ ┌───────▼──────┐
                            │ Customer │ │ Products │ │   Services   │
                            │  Signup  │ │  Signup  │ │    Signup    │
                            └─────┬────┘ └────┬─────┘ └──────┬───────┘
                                  │           │              │
                            ┌─────▼───────────▼──────────────▼─────┐
                            │         Account Created              │
                            └─────────────────┬────────────────────┘
                                              │
                              ┌───────────────┴───────────────┐
                              │                               │
                       ┌──────▼──────┐              ┌─────────▼─────────┐
                       │  Customer   │              │     Business      │
                       │   → /tabs   │              │ → /business-      │
                       │             │              │   onboarding      │
                       └─────────────┘              └───────────────────┘
```

---

## Post-Implementation Checklist

- [ ] Welcome screen displays correctly on Android
- [ ] Welcome screen displays correctly on iOS
- [ ] Role cards are tappable with proper feedback
- [ ] Customer signup creates account and redirects to /tabs
- [ ] Business (Products) signup pre-selects "product" type
- [ ] Business (Services) signup pre-selects "service" type
- [ ] Business signup redirects to onboarding then dashboard
- [ ] "Sign In" link goes to login-select screen
- [ ] Login-select shows Customer/Business options
- [ ] Google Sign In works from login-select
- [ ] Authenticated users skip welcome and go directly to home/dashboard
- [ ] Logout returns user to welcome screen
- [ ] Back button from signup returns to welcome (not /tabs)

---

## Timeline Estimate

| Task | Effort |
|------|--------|
| Create welcome.tsx | ~1 hour |
| Create login-select.tsx | ~30 min |
| Modify index.tsx | ~15 min |
| Modify _layout.tsx | ~10 min |
| Modify business-auth/signup.tsx | ~20 min |
| Update auth screen links | ~15 min |
| Testing & polish | ~1 hour |
| **Total** | **~3-4 hours** |

---

## Questions Resolved

| Question | Answer |
|----------|--------|
| Role choices | 3: Customer, Business (Products), Business (Services) |
| Splash screen | No - jump straight to role selection |
| Guest browsing | No - must create account |
| Social login | Google only (no Apple yet) |
| Sign in option | Yes - "Already have an account?" link |
| Business post-signup | Dashboard with checklist |
| Design style | Match existing screens |

---

**Ready to implement? Say "build it" and I'll create all the files.**
