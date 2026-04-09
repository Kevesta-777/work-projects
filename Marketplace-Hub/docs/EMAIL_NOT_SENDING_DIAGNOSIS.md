# Email Not Sending - Diagnosis Guide

**Date:** February 2026  
**Status:** 🔴 **ISSUE IDENTIFIED**

---

## Problem

No emails are being sent after payment completion.

---

## Root Cause Analysis

### Issue 1: Webhook Not Processing
**Problem:** Payment succeeded on Stripe, but webhook didn't update order status  
**Impact:** `handlePaymentSucceeded()` never ran → Emails never sent  
**Location:** `server/src/services/stripeService.ts` - `handlePaymentSucceeded()` (lines 1770-1906)

### Issue 2: Email Service Configuration
**Problem:** Email service may not be properly configured  
**Impact:** Even if webhook fires, emails won't send  
**Location:** `server/src/services/emailService.ts`

---

## Diagnosis Steps

### 1. Check Email Service Configuration

**Check backend logs on startup:**
```
[EmailService] ✓ Resend initialized successfully
```
OR
```
[EmailService] RESEND_API_KEY not configured. Falling back to SMTP.
[EmailService] ✓ SMTP server is ready to send emails
```

**If you see:**
```
[EmailService] SMTP credentials not configured. Email sending will be disabled.
```
→ **Email service is NOT configured**

### 2. Check Environment Variables

**Required for Resend:**
```env
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=hello@localito.com  # Optional
RESEND_FROM_NAME=Localito              # Optional
```

**Required for SMTP (fallback):**
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
SMTP_FROM_EMAIL=noreply@localito.com
SMTP_FROM_NAME=Localito
```

### 3. Check Health Endpoint

**Visit:** `GET /api/health`

**Look for:**
```json
{
  "services": {
    "email": "configured (Resend)"  // ✅ Good
    // OR
    "email": "not configured"        // ❌ Problem
  }
}
```

### 4. Check Webhook Processing

**Check backend logs after payment:**
```
[Stripe] Order confirmation email sent to customer for order ...
[Stripe] New order alert email sent to business for order ...
```

**If you DON'T see these logs:**
→ Webhook didn't process → Emails weren't sent

---

## Solutions

### Solution 1: Manual Sync (Immediate Fix)

**Use the "Sync Payment" button:**
1. Go to `/orders` page
2. Click "Sync Payment" on the order
3. This will:
   - Verify payment with Stripe
   - Update order status
   - **Send confirmation emails**

### Solution 2: Configure Email Service

**Option A: Use Resend (Recommended)**
1. Get API key from https://resend.com/api-keys
2. Add to environment:
   ```env
   RESEND_API_KEY=re_...
   ```
3. Restart backend

**Option B: Use SMTP (Fallback)**
1. Configure SMTP credentials:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASSWORD=your-app-password
   ```
2. Restart backend

### Solution 3: Fix Webhook Configuration

**Ensure webhook is configured in Stripe Dashboard:**
1. Go to https://dashboard.stripe.com/webhooks
2. Verify endpoint: `https://your-backend-domain.com/api/stripe/webhook`
3. Verify `STRIPE_WEBHOOK_SECRET` is set
4. Check webhook events are being delivered

---

## Testing Email Sending

### Test 1: Health Check
```bash
curl http://localhost:5000/api/health
```
Check `services.email` field

### Test 2: Manual Sync
1. Complete a test payment
2. Click "Sync Payment" on order
3. Check backend logs for:
   ```
   [Stripe Sync] Payment succeeded but order still awaiting_payment. Processing manually...
   [Stripe] Order confirmation email sent to customer for order ...
   [EmailService] ✓ Email sent successfully via Resend to ...
   ```

### Test 3: Direct Email Test
```typescript
// In backend console or test endpoint
await emailService.sendOrderConfirmationEmail(
  'test@example.com',
  {
    customerName: 'Test User',
    orderId: 'test-order',
    items: [{ name: 'Test Product', quantity: 1, price: 10 }],
    totalAmount: 10,
    cashbackAmount: 0.1,
    businessName: 'Test Business',
    businessAddress: '123 Test St',
    pickupTime: 'Ready for pickup',
  }
);
```

---

## Common Issues

### Issue: "RESEND_API_KEY not configured"
**Fix:** Set `RESEND_API_KEY` environment variable

### Issue: "SMTP credentials not configured"
**Fix:** Set `SMTP_USER` and `SMTP_PASSWORD` environment variables

### Issue: "Email sent successfully" but no email received
**Possible causes:**
- Email in spam folder
- Invalid recipient email
- Resend domain not verified
- SMTP authentication failed

**Check:**
- Resend dashboard → Emails → Check delivery status
- SMTP logs for authentication errors

### Issue: Webhook not firing
**Fix:** See `STRIPE_WEBHOOK_VERIFICATION.md`

---

## Next Steps

1. ✅ Check `/api/health` endpoint for email service status
2. ✅ Configure `RESEND_API_KEY` or SMTP credentials
3. ✅ Use "Sync Payment" button to trigger emails for existing orders
4. ✅ Verify webhook configuration for future orders

---

## Quick Fix Command

**To manually trigger emails for an order:**
1. Click "Sync Payment" on the order
2. OR call: `POST /api/orders/:id/sync-payment`

This will:
- Verify payment with Stripe
- Update order status
- Send confirmation emails (customer + business)
