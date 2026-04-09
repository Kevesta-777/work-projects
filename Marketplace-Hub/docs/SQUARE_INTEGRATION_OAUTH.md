# Square integration: OAuth vs personal access token (official guidance)

This doc summarises **Square’s official documentation** on access tokens and OAuth so we can answer sellers (e.g. Sam at Share Your Story) and align Localito with best practice.

## Official Square guidance

From [Square: Access Tokens](https://developer.squareup.com/docs/build-basics/access-tokens):

- **OAuth access token** – For apps that access Square **on behalf of** account owners (sellers). Sellers sign in to Square and grant **specific permissions (scopes)**. The app then uses an OAuth access token (and refresh token) to call the API.
- **Personal access token (PAT)** – Gives **unrestricted** API access to **one** Square account. Square says it is “generally used for testing” and is intended for “custom integrations that **only access your own** Square account.”

Square states clearly:

> **In production environments, multi-tenant applications that serve multiple sellers should use OAuth access tokens.**  
> For custom integrations that only access your own Square account, personal access tokens are suitable for production use.

So for **Localito** (many businesses/sellers connecting their own Square account), **OAuth is the correct and recommended approach**. A personal access token is **not** the right production mechanism for this use case.

### Why PAT is a bad fit for sellers

- A **personal access token** can be used to **impersonate the account owner** and has **full access** to that Square account (payments, items, locations, etc.).
- Square explicitly says: **do not share** access tokens (e.g. in support threads, forums, or with third parties).
- Sellers (like Sam) are right to be uncomfortable pasting a PAT into an app: if that token were ever exposed, their entire Square account would be at risk.
- OAuth avoids that: the seller authorises the app via Square’s login page; the app never sees their Square password and receives a **scoped** token that can be limited to what Localito actually needs (e.g. inventory/items, locations).

---

## Current Localito behaviour

- The app currently uses a **manual “connect with token”** flow: the business enters **access token** and **location ID** in Settings (e.g. `customer-app/app/business-tabs/settings/square.tsx`).
- The backend stores these in `businesses.square_access_token` and `businesses.square_location_id` and uses them for inventory sync (`squareService.ts`, product list sync).
- This is effectively a **personal access token** flow: the seller (or their developer) copies a token from the [Square Developer Console](https://developer.squareup.com/apps) (Credentials → Production access token) and pastes it into Localito.

So today we are **not** using OAuth for Square; we are using a PAT-style flow. That’s why Sam’s concern (“I’m not sure if I feel comfortable sharing a personal access token”) matches Square’s own guidance: for a multi-tenant app, we **should** use OAuth.

---

## Recommended direction: OAuth for Square

1. **Use OAuth for production**  
   Sellers should **not** paste a personal access token. They should click “Connect to Square” in Localito, be sent to Square’s authorization page, sign in, grant only the permissions we need (e.g. inventory, locations), and then be redirected back. Localito’s backend exchanges the authorization code for an **OAuth access token** and **refresh token** and stores those securely.

2. **Square OAuth flow (high level)**  
   - **Redirect URL** – Registered in [Developer Console → OAuth](https://developer.squareup.com/apps) (e.g. `https://your-backend.localito.com/api/business/square/oauth/callback`).  
   - **Authorization URL** – Send the seller to Square (e.g. `https://connect.squareup.com/oauth2/authorize?client_id=...&scope=...&session=false&state=...`).  
   - **Callback** – Your backend receives `code` and `state` (validate `state` for CSRF), then calls Square’s `ObtainToken` with the code (and for server-side apps, `client_id` + `client_secret`). Square returns `access_token` and `refresh_token`.  
   - **Storage** – Store OAuth access and refresh tokens **encrypted** in your DB; never in frontend or version control.  
   - **Refresh** – OAuth access tokens expire (e.g. 30 days). Use the refresh token to get a new access token; Square recommends refreshing at least every 7 days.  
   - **Scopes** – Request only what you need (e.g. `MERCHANT_PROFILE_READ`, `INVENTORY_READ`, `ITEMS_READ`, locations as required). See [OAuth Permissions Reference](https://developer.squareup.com/docs/oauth-api/square-permissions).

3. **Official references**  
   - [Access tokens (overview)](https://developer.squareup.com/docs/build-basics/access-tokens)  
   - [OAuth API overview](https://developer.squareup.com/docs/oauth-api/overview)  
   - [Create redirect URL and authorization URL](https://developer.squareup.com/docs/oauth-api/create-urls-for-square-authorization)  
   - [Receive authorization and manage tokens](https://developer.squareup.com/docs/oauth-api/receive-and-manage-tokens)  
   - [OAuth best practices](https://developer.squareup.com/docs/oauth-api/best-practices)  
   - [Refresh and revoke tokens](https://developer.squareup.com/docs/oauth-api/refresh-revoke-limit-scope)

4. **Backend choice: code flow**  
   Square supports **code flow** (with `client_id` + `client_secret` on the server) and **PKCE** (for mobile/public clients). Localito’s backend is a confidential server, so **code flow** is the right fit (same idea as your existing Stripe/Shopify OAuth where the backend holds the secret).

---

## Short answer for Sam (Share Your Story)

You can send something like this (adapt as needed):

**Is it a personal access token or OAuth?**

- **For an app like Localito that many businesses use**, Square’s official guidance is to use **OAuth**, not a personal access token. So the **correct long-term setup is OAuth**.
- Right now Localito still uses a manual “paste token” flow (which is effectively a personal access token). We don’t recommend sharing that token with anyone else or using it anywhere except inside the Localito app once. We’re working on moving to **OAuth** so sellers can connect Square by clicking “Connect to Square”, signing in on Square’s page, and granting only the permissions we need—no pasting of tokens.
- **Until we ship OAuth:** If Sam wants to use the current flow, they should use the **production** access token from their **own** Square app in the [Developer Console](https://developer.squareup.com/apps) (Credentials), paste it only into Localito’s Square settings, and never share it (e.g. not in email, chat, or support). We store it securely and use it only for inventory sync. As soon as we have OAuth, we’ll recommend they disconnect and reconnect via OAuth for better security.

---

## Implementation checklist (when building Square OAuth)

- [ ] Create/use a Square application in [Developer Console](https://developer.squareup.com/apps); note **Application ID** and **Application Secret** (for code flow).
- [ ] Register the **redirect URL** (e.g. `https://api.yourdomain.com/api/business/square/oauth/callback`) under OAuth in the Developer Console.
- [ ] Backend: add route that redirects the seller to Square’s authorization URL (with `client_id`, `scope`, `state`, `session=false`).
- [ ] Backend: add callback route that receives `code` and `state`, validates `state`, calls `ObtainToken`, stores `access_token` and `refresh_token` (encrypted) per business.
- [ ] Request minimal **scope** (e.g. locations + inventory/items as needed); see [Square OAuth Permissions](https://developer.squareup.com/docs/oauth-api/square-permissions).
- [ ] Implement **refresh** (e.g. background job or on-use check): refresh at least every 7 days; handle `ACCESS_TOKEN_EXPIRED` / `ACCESS_TOKEN_REVOKED` and prompt re-auth.
- [ ] Replace “paste token” UI with a “Connect to Square” button that starts the OAuth redirect.
- [ ] Optionally: call `RevokeToken` when the business disconnects Square in your app; show connection status via something like `ListLocations` to verify the token.

This keeps Localito aligned with **official Square practices and documentation** and addresses Sam’s (and any seller’s) security concerns about sharing a personal access token.
