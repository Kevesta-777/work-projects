`cl`
A comprehensive React Native mobile application for the Localito marketplace, supporting both customers and businesses.

## ✅ Completed Features

### Core Infrastructure
- ✅ Expo Router setup with TypeScript
- ✅ API client with cookie-based authentication
- ✅ AuthContext with role management
- ✅ Design system (colors, spacing, typography)
- ✅ Type definitions

### Authentication
- ✅ Customer login and signup screens
- ✅ Customer auth layout
- ✅ Navigation layouts (customer tabs, business tabs)

## 🚧 In Progress

### Customer Features
- Home screen (hero, categories, featured products)
- Search page with filters
- Product detail page
- Cart page
- Checkout page
- Orders list and detail
- Wishlist page
- User points page
- Messages/chat page
- Profile page

### Business Features
- Business authentication
- Dashboard with stats
- Products management
- Orders management
- Settings page
- Square settings
- Posts page
- Payouts page
- Business messages
- Public business profile

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:

Create a `.env` file in the `customer-app` directory:
```env
# API Configuration
EXPO_PUBLIC_API_URL=http://localhost:5000/api

# Google OAuth Configuration (for mobile app)
# Use WEB Client ID from Google Cloud Console
# This is the same client ID used for web applications
EXPO_PUBLIC_GOOGLE_CLIENT_ID_MOBILE=your-web-client-id.apps.googleusercontent.com
```

**Important:** 
- Use the **Web Application** client ID (not Android/iOS)
- The redirect URI will be generated automatically by Expo
- Register the generated redirect URI in Google Cloud Console under "Authorized redirect URIs"

3. Start the app:
```bash
npm start
```

## Project Structure

```
customer-app/
├── app/                    # App screens and routes
│   ├── (auth)/             # Customer authentication
│   ├── (tabs)/             # Customer tab navigation
│   ├── (business-auth)/    # Business authentication
│   ├── (business-tabs)/    # Business tab navigation
│   ├── product/[id].tsx    # Product detail
│   ├── checkout.tsx        # Checkout
│   ├── order/[id].tsx      # Order detail
│   └── ...
├── contexts/               # React contexts
│   └── AuthContext.tsx
├── lib/                    # Utilities
│   ├── api.ts              # API client
│   └── categories.ts       # Category data
├── types/                  # TypeScript types
│   └── product.ts
└── constants/              # Design system
    └── colors.ts
```

## API Integration

All API calls use the `apiClient` from `lib/api.ts` which handles:
- Cookie-based authentication
- Error handling
- Request/response formatting

## Push notifications (Android APK)

For push notifications to work on a **real device** with a built APK:

1. **Project ID** – The app uses `extra.eas.projectId` from `app.config.js` so the push token is valid in standalone builds. No need to set `EXPO_PUBLIC_PROJECT_ID` unless you override.

2. **FCM for EAS Build** – Configure Android FCM credentials for your EAS project:
   - Run `eas credentials` and configure Android; or
   - In [Expo dashboard](https://expo.dev) → your project → Credentials → Android, add FCM (e.g. upload `google-services.json` or server key).
   - See [Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/).

3. **Device** – Use a real device (not emulator). Grant notification permission when prompted after login.

4. **Customer and business** – Both roles use the same auth; push is registered once per user after login. In-app notifications are filtered by role (customer vs business) on the `/notifications` screen.

## Design System

The app uses the same design system as the web frontend:
- Primary color: #094b9e
- Accent color: #FFA500
- Consistent spacing and typography
- Card-based layouts

