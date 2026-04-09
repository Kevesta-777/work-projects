# Post-Purchase Customer UX Analysis - BMAD

**Date:** February 2026  
**Analysis Type:** Customer Journey - Post-Purchase Flow  
**Methodology:** BMAD (Business, Model, Actions, Design)  
**Status:** ✅ **ALL GAPS FIXED** - See `POST_PURCHASE_EMAIL_IMPLEMENTATION.md` for implementation details

---

## B - Business Goal

**Primary Objective:** Ensure customers have a seamless, informative, and reassuring experience after completing a purchase, with clear communication at every step.

**Success Metrics:**
- Customers receive immediate order confirmation
- Customers can easily track order status
- Customers understand next steps (pickup/collection)
- Customers feel confident about their purchase
- Reduced support inquiries about order status

---

## M - Model (Current State Analysis)

### Post-Purchase Flow Map

```
1. Customer completes checkout
   ↓
2. Redirected to Stripe Checkout
   ↓
3. Payment processed
   ↓
4. Stripe webhook: checkout.session.completed
   ↓
5. Redirect to: /orders/:id?success=true
   ↓
6. Order Detail Page loads
   ↓
7. [GAP] Email confirmation?
   ↓
8. Order status: "processing" → "ready_for_pickup" → "picked_up"
```

### Current Implementation Analysis

#### ✅ What Works

1. **Order Creation Flow:**
   - Orders created with status `awaiting_payment`
   - Stripe checkout session created
   - Customer redirected to Stripe

2. **Payment Success Handling:**
   - Stripe webhook processes `checkout.session.completed`
   - Order status updated to `processing`
   - Stock deducted
   - Cart cleared
   - Points redeemed/awarded
   - Transaction committed

3. **Post-Payment Redirect:**
   - Customer redirected to `/orders/:id?success=true`
   - Success toast shown: "Payment successful - Your order has been confirmed"
   - Order detail page displays order information

4. **Order Detail Page:**
   - Shows order items, total, status
   - Displays business information
   - Shows pickup location
   - QR code available (if generated)
   - Cashback points displayed

5. **Order Status Tracking:**
   - Customers can view orders at `/orders`
   - Order status badges visible
   - Status transitions: `processing` → `ready_for_pickup` → `picked_up`

#### ❌ Critical Gaps Identified

### Gap 1: Missing Order Confirmation Email
**Severity:** 🔴 **CRITICAL**

**Issue:**
- Documentation states emails should be sent after payment (`EMAIL_UX_FLOW.md`)
- Email service has `sendOrderConfirmationEmail` method implemented
- **BUT:** No email sending code in webhook handler (`stripeService.ts`)

**Evidence:**
```typescript
// server/src/services/stripeService.ts - handlePaymentSucceeded()
// Lines 1313-1586
// ✅ Stock deducted
// ✅ Cart cleared  
// ✅ Points awarded
// ❌ NO EMAIL SENT
```

**Impact:**
- Customers don't receive email confirmation
- No email record of order details
- Customers must rely on in-app order page
- Poor UX if customer closes browser/app
- No offline access to order information

**Expected Behavior (from docs):**
```typescript
// Should be called after payment succeeds
await emailService.sendOrderConfirmationEmail(
  customer.email,
  {
    customerName: customer.username,
    orderId: order.id,
    items: orderItems,
    totalAmount: order.total,
    cashbackAmount: order.total * 0.01,
    businessName: business.business_name,
    businessAddress: business.address,
    qrCodeUrl: qrCodeUrl
  }
);
```

### Gap 2: Missing Business Notification Email
**Severity:** 🔴 **CRITICAL**

**Issue:**
- Business should receive notification when order is placed
- `sendNewOrderAlertEmail` exists but not called
- Business may miss orders if not actively checking dashboard

**Impact:**
- Businesses don't know about new orders immediately
- Delayed order processing
- Poor business experience
- Potential lost sales if business doesn't check dashboard

### Gap 3: Inconsistent Email Sending
**Severity:** 🟡 **MEDIUM**

**Issue:**
- Service orders: Emails sent during order creation (before payment)
- Product orders: No emails sent at all
- Inconsistent behavior between product and service orders

**Evidence:**
```typescript
// server/src/routes/index.ts - Lines 2667-2728
// ✅ Service orders: sendBookingConfirmationToCustomer() called
// ❌ Product orders: No email sent
```

**Impact:**
- Confusing UX - some orders get emails, others don't
- Customers expect confirmation emails for all orders

### Gap 4: No Order Ready Notification
**Severity:** 🟡 **MEDIUM**

**Issue:**
- When business marks order as "ready_for_pickup"
- `sendOrderReadyForPickupEmail` exists but not called
- Customer must manually check order status

**Impact:**
- Customers don't know when order is ready
- Delayed pickup
- Poor customer experience

### Gap 5: No Collection Confirmation Email
**Severity:** 🟡 **MEDIUM**

**Issue:**
- After QR code scanned and order collected
- `sendOrderCollectionConfirmedEmail` exists but not called
- Customer doesn't get confirmation of collection
- Cashback confirmation missing

**Impact:**
- Customer uncertainty about collection status
- Missing cashback confirmation
- No final order closure communication

### Gap 6: Post-Purchase Navigation Gaps
**Severity:** 🟡 **MEDIUM**

**Issue:**
- After payment success, customer lands on order detail page
- No clear "What's Next?" guidance
- No link to view all orders
- No link to continue shopping

**Current State:**
```typescript
// order-detail.tsx - Line 279
<Link href="/orders">
  <Button variant="ghost" className="mb-4">
    <ArrowLeft className="mr-2 h-4 w-4" />
    Back to Orders
  </Button>
</Link>
```

**Missing:**
- Success celebration/confirmation message
- Clear next steps
- "Continue Shopping" CTA
- Order timeline/status visualization

### Gap 7: Multi-Business Order Confusion
**Severity:** 🟡 **MEDIUM**

**Issue:**
- Multiple checkout sessions for multiple businesses
- Customer may be confused about which order is which
- No clear indication of order grouping

**Current Flow:**
1. Order created for Business A → Checkout Session 1
2. Order created for Business B → Checkout Session 2
3. Customer pays Business A → Redirected to Order A
4. Customer must pay Business B → Redirected to Order B
5. **Gap:** No summary of all orders placed

**Impact:**
- Customer confusion about multiple payments
- Unclear which orders are complete
- Difficult to track all orders from one session

---

## A - Actions (What Needs to Be Fixed)

### Priority 1: Implement Order Confirmation Emails (CRITICAL)

**Action Items:**
1. Add email sending to `handlePaymentSucceeded` webhook handler
2. Send order confirmation email to customer
3. Send new order alert email to business
4. Include QR code in email (if available)
5. Include cashback information

**Files to Modify:**
- `server/src/services/stripeService.ts` - Add email sending after payment succeeds
- May need to import `emailService` and fetch order/business/customer details

### Priority 2: Implement Status Change Emails

**Action Items:**
1. Add email sending when order status changes to `ready_for_pickup`
2. Add email sending when order is collected (`picked_up`)
3. Include collection confirmation with cashback details

**Files to Modify:**
- `server/src/routes/index.ts` - Order status update endpoint (`PUT /orders/:id/status`)

### Priority 3: Enhance Post-Purchase UI

**Action Items:**
1. Add success celebration on order detail page
2. Add "What's Next?" section
3. Add "Continue Shopping" CTA
4. Add order timeline visualization
5. Improve multi-business order handling

**Files to Modify:**
- `client/src/pages/order-detail.tsx`

### Priority 4: Standardize Email Sending

**Action Items:**
1. Ensure all orders (products + services) get confirmation emails
2. Move service booking emails to post-payment (currently pre-payment)
3. Consistent email timing across all order types

---

## D - Design (Proposed Solutions)

### Solution 1: Add Email Sending to Payment Webhook

```typescript
// server/src/services/stripeService.ts
// In handlePaymentSucceeded(), after transaction commits:

// Send order confirmation email to customer
try {
  const orderDetailsResult = await pool.query(
    `SELECT o.*, u.username, u.email as customer_email,
            b.business_name, b.business_address, b.postcode, b.city
     FROM orders o
     JOIN users u ON o.user_id = u.id
     JOIN businesses b ON o.business_id = b.id
     WHERE o.id = $1`,
    [orderId]
  );
  
  const orderDetails = orderDetailsResult.rows[0];
  
  // Get order items
  const itemsResult = await pool.query(
    `SELECT oi.*, p.name as product_name
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     WHERE oi.order_id = $1`,
    [orderId]
  );
  
  // Get service items
  const servicesResult = await pool.query(
    `SELECT osi.*, s.name as service_name
     FROM order_service_items osi
     JOIN services s ON osi.service_id = s.id
     WHERE osi.order_id = $1`,
    [orderId]
  );
  
  // Combine items
  const allItems = [
    ...itemsResult.rows.map(item => ({
      name: item.product_name,
      quantity: item.quantity,
      price: parseFloat(item.price)
    })),
    ...servicesResult.rows.map(item => ({
      name: item.service_name,
      quantity: item.quantity,
      price: parseFloat(item.price)
    }))
  ];
  
  // Send customer confirmation email
  await emailService.sendOrderConfirmationEmail(
    orderDetails.customer_email,
    {
      customerName: orderDetails.username,
      orderId: orderId,
      items: allItems,
      totalAmount: parseFloat(orderDetails.total),
      cashbackAmount: parseFloat(orderDetails.points_earned || 0),
      businessName: orderDetails.business_name,
      businessAddress: [
        orderDetails.business_address,
        orderDetails.postcode,
        orderDetails.city
      ].filter(Boolean).join(", "),
      googleMapsLink: `https://maps.google.com/?q=${encodeURIComponent(
        [orderDetails.business_address, orderDetails.postcode, orderDetails.city]
          .filter(Boolean).join(", ")
      )}`,
      pickupTime: "Ready for pickup - check order status for updates",
      qrCodeUrl: orderDetails.qr_code || undefined
    }
  );
  
  // Send business notification email
  const businessUserResult = await pool.query(
    `SELECT email FROM users WHERE id = (SELECT user_id FROM businesses WHERE id = $1)`,
    [businessId]
  );
  
  if (businessUserResult.rows.length > 0) {
    await emailService.sendNewOrderAlertEmail(
      businessUserResult.rows[0].email,
      {
        orderId: orderId,
        customerName: orderDetails.username,
        customerEmail: orderDetails.customer_email,
        items: allItems,
        totalAmount: parseFloat(orderDetails.total),
        collectionTimeSlot: orderDetails.pickup_time_slot || "To be confirmed",
        manageOrderLink: `${process.env.FRONTEND_URL}/business/orders/${orderId}`
      }
    );
  }
} catch (emailError: any) {
  // Log but don't fail - email is non-critical
  console.error(`[Stripe] Failed to send order confirmation emails for order ${orderId}:`, emailError);
}
```

### Solution 2: Add Status Change Emails

```typescript
// server/src/routes/index.ts
// In PUT /orders/:id/status endpoint, after status update:

if (status === 'ready_for_pickup') {
  try {
    // Get customer and order details
    const orderResult = await pool.query(
      `SELECT o.*, u.email as customer_email, u.username,
              b.business_name, b.opening_hours
       FROM orders o
       JOIN users u ON o.user_id = u.id
       JOIN businesses b ON o.business_id = b.id
       WHERE o.id = $1`,
      [req.params.id]
    );
    
    if (orderResult.rows.length > 0) {
      const order = orderResult.rows[0];
      
      await emailService.sendOrderReadyForPickupEmail(
        order.customer_email,
        {
          customerName: order.username,
          orderId: order.id,
          businessName: order.business_name,
          items: [...], // Get items
          openingHours: order.opening_hours,
          qrCodeUrl: order.qr_code || undefined
        }
      );
    }
  } catch (emailError) {
    console.error('Failed to send ready for pickup email:', emailError);
  }
}

if (status === 'picked_up') {
  try {
    // Send collection confirmation with cashback
    await emailService.sendOrderCollectionConfirmedEmail(
      customer.email,
      {
        customerName: customer.username,
        orderId: order.id,
        items: [...],
        cashbackAmount: order.points_earned,
        newCashbackBalance: updatedBalance
      }
    );
  } catch (emailError) {
    console.error('Failed to send collection confirmation email:', emailError);
  }
}
```

### Solution 3: Enhance Order Detail Page UX

```typescript
// client/src/pages/order-detail.tsx
// Add success state and next steps:

{params.get("success") === "true" && (
  <Alert className="mb-6 border-green-500 bg-green-50 dark:bg-green-900/20">
    <CheckCircle className="h-4 w-4 text-green-600" />
    <AlertTitle className="text-green-800 dark:text-green-200">
      Order Confirmed! 🎉
    </AlertTitle>
    <AlertDescription className="text-green-700 dark:text-green-300">
      Your order has been placed successfully. You'll receive a confirmation email shortly.
      <div className="mt-4 space-y-2">
        <p className="font-semibold">What's Next?</p>
        <ul className="list-disc list-inside space-y-1 text-sm">
          <li>We'll notify you when your order is ready for pickup</li>
          <li>Bring your QR code (shown below) when collecting</li>
          <li>You'll earn {order.points_earned ? `£${order.points_earned.toFixed(2)}` : 'cashback'} after collection</li>
        </ul>
      </div>
    </AlertDescription>
  </Alert>
)}

{/* Add Continue Shopping CTA */}
<div className="mt-6 flex gap-4">
  <Link href="/search">
    <Button>Continue Shopping</Button>
  </Link>
  <Link href="/orders">
    <Button variant="outline">View All Orders</Button>
  </Link>
</div>
```

---

## Summary of Gaps

| Gap | Severity | Impact | Fix Priority |
|-----|----------|--------|--------------|
| Missing Order Confirmation Email | 🔴 Critical | No email record, poor UX | P0 |
| Missing Business Notification Email | 🔴 Critical | Businesses miss orders | P0 |
| No Order Ready Notification | 🟡 Medium | Delayed pickup | P1 |
| No Collection Confirmation | 🟡 Medium | Customer uncertainty | P1 |
| Inconsistent Email Sending | 🟡 Medium | Confusing UX | P1 |
| Post-Purchase UI Gaps | 🟡 Medium | Unclear next steps | P2 |
| Multi-Business Order Confusion | 🟡 Medium | Customer confusion | P2 |

---

## Email Status Summary

### ✅ Emails That ARE Sent
1. **Service Booking Confirmation** - Sent during order creation (before payment)
   - Customer: `sendBookingConfirmationToCustomer`
   - Business: `sendBookingNotificationToBusiness`

### ❌ Emails That Are NOT Sent (But Should Be)
1. **Order Confirmation Email** - After payment succeeds
2. **New Order Alert Email** - To business after payment
3. **Order Ready for Pickup Email** - When status changes
4. **Collection Confirmed Email** - After QR scan/collection

---

## Recommendations

1. **Immediate (P0):** Implement order confirmation emails in payment webhook
2. **Short-term (P1):** Add status change emails
3. **Medium-term (P2):** Enhance post-purchase UI
4. **Long-term (P3):** Add email preferences, order timeline, etc.

---

## Testing Checklist

After implementation, verify:
- [ ] Customer receives confirmation email after payment
- [ ] Business receives new order alert email
- [ ] Email includes all order details
- [ ] Email includes QR code (if available)
- [ ] Email includes cashback information
- [ ] Customer receives "ready for pickup" email
- [ ] Customer receives collection confirmation email
- [ ] Emails work for both product and service orders
- [ ] Multi-business orders handled correctly
