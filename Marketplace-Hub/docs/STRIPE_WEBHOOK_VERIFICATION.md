# Stripe Webhook Sync Verification

**Date:** February 2026  
**Status:** ✅ **SYNCED** (with proper configuration)

---

## ✅ Current Implementation Status

### Webhook Endpoint
- **URL:** `/api/stripe/webhook`
- **Method:** `POST`
- **Location:** `server/src/app.ts` (lines 67-103)
- **Signature Verification:** ✅ Implemented
- **Raw Body Parsing:** ✅ Correctly configured (before JSON middleware)

### Webhook Events Handled
- ✅ `payment_intent.succeeded` → Updates order status to `processing`
- ✅ `payment_intent.payment_failed` → Marks order as `cancelled`
- ✅ `checkout.session.completed` → Updates order status to `processing`
- ✅ `account.updated` → Updates Stripe Connect account status

### Payment Status Sync Flow
1. ✅ Customer completes payment → Stripe processes
2. ✅ Stripe sends `payment_intent.succeeded` webhook
3. ✅ Backend verifies webhook signature
4. ✅ Backend updates order status to `processing`
5. ✅ Frontend polls for status updates (every 5 seconds)
6. ✅ Frontend shows updated status automatically

---

## 🔧 Configuration Required

### 1. Stripe Dashboard Setup

**You MUST configure the webhook endpoint in Stripe Dashboard:**

1. Go to [Stripe Dashboard → Webhooks](https://dashboard.stripe.com/webhooks)
2. Click **"Add endpoint"**
3. **Endpoint URL:** `https://your-backend-domain.com/api/stripe/webhook`
   - **Production:** `https://localito-backend.onrender.com/api/stripe/webhook`
   - **Local:** Use Stripe CLI (see below)
4. **⚠️ CRITICAL:** Enable **"Listen to events on Connected accounts"**
5. **Select Events:**
   - ✅ `payment_intent.succeeded`
   - ✅ `payment_intent.payment_failed`
   - ✅ `checkout.session.completed`
   - ✅ `account.updated`
6. **Copy the Signing Secret** (starts with `whsec_...`)
7. **Set Environment Variable:**
   ```env
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```

### 2. Environment Variable Check

**Verify `STRIPE_WEBHOOK_SECRET` is set:**
```bash
# In your backend environment
echo $STRIPE_WEBHOOK_SECRET
# Should output: whsec_...
```

**If not set:**
- ❌ Webhooks will be rejected (400 error)
- ❌ Payment status won't update automatically
- ❌ Orders will remain in `awaiting_payment` status

---

## 🧪 Testing Webhook Sync

### Option 1: Stripe Dashboard Test

1. Go to [Stripe Dashboard → Webhooks](https://dashboard.stripe.com/webhooks)
2. Click on your webhook endpoint
3. Click **"Send test webhook"**
4. Select `payment_intent.succeeded`
5. Check backend logs for:
   ```
   [Webhook] Event constructed successfully. Type: payment_intent.succeeded
   [Stripe] Processing payment for order ...
   [Stripe] Order ... status updated to 'processing'
   ```

### Option 2: Stripe CLI (Local Testing)

```bash
# Install Stripe CLI
# https://stripe.com/docs/stripe-cli

# Forward webhooks to local server
stripe listen --forward-to localhost:5000/api/stripe/webhook

# The CLI will output a webhook secret - use this for local testing
# Set in .env: STRIPE_WEBHOOK_SECRET=whsec_...
```

### Option 3: Check Backend Logs

**When a payment succeeds, you should see:**
```
[Webhook] Signature header present: true
[Webhook] Webhook secret configured: true
[Webhook] Attempting to construct webhook event...
[Webhook] Event constructed successfully. Type: payment_intent.succeeded ID: evt_...
[Stripe Webhook] Processing payment_intent.succeeded { eventId: 'evt_...', orderId: '...', ... }
[Stripe] Processing payment for order ...
[Stripe] Order ... status updated to 'processing'
[Stripe] Transaction committed successfully for order ...
[Webhook] Webhook processed successfully
```

**If you see errors:**
- `Missing stripe-signature header` → Webhook not from Stripe
- `Webhook secret not configured` → `STRIPE_WEBHOOK_SECRET` not set
- `No signatures found matching the expected signature` → Wrong webhook secret

---

## 🔍 Verification Checklist

- [ ] Webhook endpoint configured in Stripe Dashboard
- [ ] `STRIPE_WEBHOOK_SECRET` environment variable set
- [ ] "Listen to events on Connected accounts" enabled
- [ ] All 4 events selected (`payment_intent.succeeded`, `payment_intent.payment_failed`, `checkout.session.completed`, `account.updated`)
- [ ] Backend logs show webhook events being received
- [ ] Order status updates from `awaiting_payment` to `processing` after payment
- [ ] Frontend polling detects status changes

---

## 🚨 Common Issues

### Issue 1: Webhook Not Received
**Symptoms:** Payment succeeds but order status doesn't update

**Causes:**
- Webhook endpoint not configured in Stripe Dashboard
- Backend URL incorrect
- Backend not accessible from internet (for production)

**Fix:**
1. Check Stripe Dashboard → Webhooks → Events (see if events are being sent)
2. Verify backend URL is correct
3. Check backend is running and accessible

### Issue 2: Webhook Signature Verification Failed
**Symptoms:** `No signatures found matching the expected signature`

**Causes:**
- `STRIPE_WEBHOOK_SECRET` doesn't match Stripe Dashboard secret
- Using test secret for live webhooks (or vice versa)

**Fix:**
1. Get correct secret from Stripe Dashboard → Webhooks → Your endpoint → Signing secret
2. Update `STRIPE_WEBHOOK_SECRET` environment variable
3. Restart backend

### Issue 3: Order Status Not Updating
**Symptoms:** Webhook received but order still `awaiting_payment`

**Causes:**
- Order status changed before webhook processed
- Webhook processing failed silently
- Database transaction rolled back

**Fix:**
1. Check backend logs for webhook processing errors
2. Verify order exists in database
3. Check if order status is already `processing` (webhook might have processed twice)

---

## 📊 Monitoring

### Check Webhook Delivery Status

1. Go to [Stripe Dashboard → Webhooks](https://dashboard.stripe.com/webhooks)
2. Click on your endpoint
3. View **"Recent events"** tab
4. Check delivery status:
   - ✅ **Succeeded** → Webhook delivered and processed
   - ❌ **Failed** → Check error message and backend logs

### Backend Log Monitoring

**Watch for these log patterns:**
```bash
# Successful webhook
[Webhook] Event constructed successfully
[Stripe] Order ... status updated to 'processing'

# Failed webhook
[Webhook] Webhook processing failed: ...
[Stripe] Transaction rolled back for order ...
```

---

## ✅ Summary

**Your payment status sync IS synced with Stripe IF:**
1. ✅ Webhook endpoint is configured in Stripe Dashboard
2. ✅ `STRIPE_WEBHOOK_SECRET` is set correctly
3. ✅ Backend is receiving webhook events (check logs)
4. ✅ Order status updates after payment (check database)

**If any of these are missing, the sync will NOT work.**

---

## 🔗 Quick Links

- **Stripe Dashboard:** https://dashboard.stripe.com/webhooks
- **API Keys:** https://dashboard.stripe.com/apikeys
- **Webhook Guide:** https://docs.stripe.com/webhooks
- **Stripe CLI:** https://stripe.com/docs/stripe-cli
