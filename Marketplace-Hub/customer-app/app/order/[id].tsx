import { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { Order } from '@/types/product';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';
import { format } from 'date-fns';
import { getOrCreateChatRoom } from '@/services/chatService';
import { initializeFirebaseAuth } from '@/lib/firebase';

export default function OrderDetailScreen() {
  const { id, success } = useLocalSearchParams<{ id: string; success?: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const { isAuthenticated, user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [qrCodeUri, setQrCodeUri] = useState<string | null>(null);
  const [loadingQR, setLoadingQR] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const paymentVerifiedRef = useRef(false); // Track if payment has been verified to prevent duplicate alerts

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace('/auth/login');
      return;
    }
    if (id) {
      fetchOrder();
    }
    // Show success message if redirected from Stripe checkout
    if (success === 'true') {
      setShowSuccessMessage(true);

      // On mobile, webhooks are often delayed or not received. Actively sync payment status
      // from Stripe so the order status updates to processing without relying on the webhook.
      verifyPaymentAndRefetch();

      // Reload order immediately, then retry a few times to catch webhook or sync result
      fetchOrder();
      const retries = [1000, 2000, 3000];
      const timers = retries.map((delay) =>
        setTimeout(() => {
          fetchOrder();
        }, delay)
      );

      const hideTimer = setTimeout(() => {
        setShowSuccessMessage(false);
      }, 5000);

      return () => {
        timers.forEach(clearTimeout);
        clearTimeout(hideTimer);
      };
    }
  }, [id, isAuthenticated, success]);

  // Automatic payment verification for awaiting_payment orders
  useEffect(() => {
    // No polling - webhooks handle payment verification (official Stripe approach)
    // Success page verification happens server-side on redirect
  }, [order?.id, order?.status]);

  const fetchOrder = async () => {
    try {
      const response = await apiClient.get<Order>(`/orders/${id}`);
      if (response.success && response.data) {
        setOrder(response.data);
        // Update navigation title with order number
        navigation.setOptions({
          title: `Order #${response.data.id.slice(0, 8)}`,
        });
      } else {
        setError(response.message || 'Failed to load order');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  /** Sync payment status from Stripe and refetch order. Used after redirect from checkout when webhook may not have run yet. */
  const verifyPaymentAndRefetch = async () => {
    if (!id) return;
    setVerifyingPayment(true);
    try {
      const response = await apiClient.post<{ paymentStatus: string; orderUpdated: boolean }>(
        `/orders/${id}/verify-payment`
      );
      if (response.success && response.data?.orderUpdated) {
        await fetchOrder();
      } else if (response.success) {
        await fetchOrder();
      }
    } catch (_) {
      // Sync can fail if order not found or no payment intent; still refetch to show latest state
      await fetchOrder();
    } finally {
      setVerifyingPayment(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'awaiting_payment':
        return Colors.destructive;
      case 'ready':
      case 'complete':
        return Colors.success;
      case 'cancelled':
        return Colors.destructive;
      case 'processing':
        return Colors.primary;
      default:
        return Colors.mutedForeground;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'awaiting_payment':
        return 'Awaiting Payment';
      case 'ready':
        return 'Ready';
      case 'complete':
        return 'Complete';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');
    }
  };

  const fetchQRCode = async () => {
    if (!order?.id) return;
    setLoadingQR(true);
    try {
      const response = await apiClient.get<{ qrCode: string }>(`/orders/${order.id}/qr-code`);
      if (response.success && response.data) {
        setQrCodeUri(response.data.qrCode);
      }
    } catch (err) {
      console.error('Failed to load QR code:', err);
    } finally {
      setLoadingQR(false);
    }
  };

  // Payment verification removed - handled by webhooks (official Stripe approach)

  const handleMessageBusiness = async () => {
    if (!order || !user) return;
    const businessId = (order as any).business_id;
    if (!businessId) {
      Alert.alert('Error', 'Cannot start chat for this order.');
      return;
    }
    setStartingChat(true);
    try {
      const bizRes = await apiClient.get<{ userId: string; businessName: string }>(`/business/${businessId}/user`);
      if (!bizRes.success || !bizRes.data) {
        Alert.alert('Error', bizRes.message || 'Could not load business.');
        return;
      }
      await initializeFirebaseAuth();
      const roomId = await getOrCreateChatRoom(
        user.id,
        bizRes.data.userId,
        user.username || 'Customer',
        bizRes.data.businessName || 'Business',
        'customer',
        'business',
        'buyer-seller'
      );
      router.push({ pathname: '/messages', params: { roomId } } as any);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to start chat.');
    } finally {
      setStartingChat(false);
    }
  };

  const retryPayment = async () => {
    if (!order?.id) return;
    
    try {
      const response = await apiClient.post<{ checkoutUrl: string }>(`/orders/${order.id}/retry-payment`);
      if (response.success && response.data?.checkoutUrl) {
        // Open checkout URL in browser (mobile will handle this)
        const Linking = require('expo-linking').default;
        await Linking.openURL(response.data.checkoutUrl);
      } else {
        Alert.alert('Error', response.message || 'Failed to retry payment');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to retry payment');
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (error || !order) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>{error || 'Order not found'}</Text>
      </View>
    );
  }

  return (
    <ScrollViewToTop style={styles.container}>
      {showSuccessMessage && (
        <View style={styles.successBanner}>
          <Ionicons name="checkmark-circle" size={24} color={Colors.success} />
          <Text style={styles.successText}>Payment successful! Your order has been confirmed.</Text>
        </View>
      )}
      <View style={styles.header}>
        <Text style={styles.title}>Order Details</Text>
        <Text style={styles.orderId}>Order #{order.id.slice(0, 8)}</Text>
      </View>

      {/* Status */}
      <View style={styles.statusCard}>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) + '20' }]}>
          <Text style={[styles.statusText, { color: getStatusColor(order.status) }]}>
            {getStatusLabel(order.status)}
          </Text>
        </View>
        <Text style={styles.orderDate}>
          Placed on {new Date(order.created_at).toLocaleDateString()} at {new Date(order.created_at).toLocaleTimeString()}
        </Text>
      </View>

      {/* Message business */}
      <TouchableOpacity
        style={styles.messageButton}
        onPress={handleMessageBusiness}
        disabled={startingChat}
      >
        {startingChat ? (
          <ActivityIndicator size="small" color={Colors.primaryForeground} />
        ) : (
          <>
            <Ionicons name="chatbubble-outline" size={22} color={Colors.primaryForeground} />
            <Text style={styles.messageButtonText}>Message business</Text>
          </>
        )}
      </TouchableOpacity>

      {/* Payment Required Alert */}
      {order.status === 'awaiting_payment' && !order.stripe_payment_intent_id && !order.stripe_session_id && (
        <View style={[styles.alertCard, { backgroundColor: Colors.destructive + '20', borderColor: Colors.destructive }]}>
          <Ionicons name="alert-circle" size={24} color={Colors.destructive} />
          <View style={styles.alertContent}>
            <Text style={[styles.alertTitle, { color: Colors.destructive }]}>
              Payment Required
            </Text>
            <Text style={styles.alertText}>
              Payment is required to confirm this order. Your order will be cancelled if payment is not completed within 15 minutes.
            </Text>
            <TouchableOpacity 
              style={[styles.retryButton, { backgroundColor: Colors.destructive }]}
              onPress={retryPayment}
            >
              <Text style={styles.retryButtonText}>Complete Payment</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Payment Verification in Progress */}
      {order.status === 'awaiting_payment' && (order.stripe_payment_intent_id || order.stripe_session_id) && (
        <View style={[styles.alertCard, { backgroundColor: Colors.primary + '20', borderColor: Colors.primary }]}>
          <ActivityIndicator size="small" color={Colors.primary} style={{ marginRight: Spacing.sm }} />
          <View style={styles.alertContent}>
            <Text style={[styles.alertTitle, { color: Colors.primary }]}>
              Verifying Payment
            </Text>
            <Text style={styles.alertText}>
              We're automatically verifying your payment. This page will update as soon as your payment is confirmed.
              {verifyingPayment && (
                <Text style={{ fontStyle: 'italic', fontSize: Typography.sizes.xs }}>
                  {' '}Checking now...
                </Text>
              )}
            </Text>
          </View>
        </View>
      )}

      {/* Order Items */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Order Items</Text>
        {/* Products */}
        {order.items && order.items.map((item) => {
          // Handle images - can be array, string, or JSON string
          let imageUrl = 'https://via.placeholder.com/80';
          if (item.images) {
            if (Array.isArray(item.images)) {
              imageUrl = item.images[0] || imageUrl;
            } else if (typeof item.images === 'string') {
              try {
                const parsed = JSON.parse(item.images);
                imageUrl = Array.isArray(parsed) ? (parsed[0] || imageUrl) : item.images;
              } catch {
                imageUrl = item.images;
              }
            }
          } else if (item.product?.images?.[0]) {
            imageUrl = item.product.images[0];
          } else if (item.product?.image) {
            imageUrl = item.product.image;
          }

          // Get product name - prefer flattened data from API
          const productName = item.product_name || item.product?.name || 'Product';

          return (
          <View key={item.id} style={styles.orderItem}>
            <Image
                source={{ uri: imageUrl }}
              style={styles.itemImage}
            />
            <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{productName}</Text>
              <Text style={styles.itemDetails}>
                  Quantity: {item.quantity} × £{Number(item.price || 0).toFixed(2)}
              </Text>
              </View>
              <Text style={styles.itemTotal}>£{(Number(item.price || 0) * item.quantity).toFixed(2)}</Text>
            </View>
          );
        })}
        {/* Services */}
        {order.serviceItems && order.serviceItems.map((item) => {
          let imageUrl = 'https://via.placeholder.com/80';
          if (item.images) {
            if (Array.isArray(item.images)) {
              imageUrl = item.images[0] || imageUrl;
            } else if (typeof item.images === 'string') {
              try {
                const parsed = JSON.parse(item.images);
                imageUrl = Array.isArray(parsed) ? (parsed[0] || imageUrl) : item.images;
              } catch {
                imageUrl = item.images;
              }
            }
          }

          return (
            <View key={item.id} style={styles.orderItem}>
              <Image source={{ uri: imageUrl }} style={styles.itemImage} />
              <View style={styles.itemInfo}>
                <View style={styles.serviceHeader}>
                  <Text style={styles.itemName}>{item.service_name || 'Service'}</Text>
                  <View style={styles.serviceBadge}>
                    <Ionicons name="calendar" size={12} color={Colors.primary} />
                    <Text style={styles.serviceBadgeText}>Service</Text>
                  </View>
                </View>
                <Text style={styles.itemDetails}>
                  Quantity: {item.quantity} × £{Number(item.price || 0).toFixed(2)}
                </Text>
                {item.booking_date && item.booking_time && (
                  <View style={styles.bookingInfo}>
                    <View style={styles.bookingRow}>
                      <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
                      <Text style={styles.bookingText}>
                        {format(new Date(item.booking_date), 'EEEE, MMMM d, yyyy')} at {item.booking_time}
                      </Text>
                    </View>
                    {item.booking_duration_minutes && (
                      <View style={styles.bookingRow}>
                        <Ionicons name="time-outline" size={16} color={Colors.primary} />
                        <Text style={styles.bookingText}>
                          Duration: {item.booking_duration_minutes} minutes
                        </Text>
                      </View>
                    )}
                    {item.booking_status && (
                      <View style={styles.bookingStatus}>
                        <Text style={styles.bookingStatusText}>
                          Status: {item.booking_status.charAt(0).toUpperCase() + item.booking_status.slice(1)}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
              <Text style={styles.itemTotal}>£{(Number(item.price || 0) * item.quantity).toFixed(2)}</Text>
            </View>
          );
        })}
      </View>

      {/* Booking Information */}
      {order.booking_date && order.booking_time && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Booking/ Pick up time</Text>
          <View style={styles.bookingCard}>
            <View style={styles.bookingRow}>
              <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
              <Text style={styles.bookingText}>
                {format(new Date(order.booking_date), 'EEEE, MMMM d, yyyy')} at {order.booking_time}
              </Text>
            </View>
            {order.booking_duration_minutes && (
              <View style={styles.bookingRow}>
                <Ionicons name="time-outline" size={20} color={Colors.primary} />
                <Text style={styles.bookingText}>
                  Duration: {order.booking_duration_minutes} minutes
                </Text>
              </View>
            )}
            {order.booking_status && (
              <View style={styles.bookingStatus}>
                <Text style={styles.bookingStatusText}>
                  Status: {order.booking_status.charAt(0).toUpperCase() + order.booking_status.slice(1)}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Shipping Info */}
      {(order.shipping_address || order.shipping_city) && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pickup Information</Text>
          {order.shipping_address && (
            <Text style={styles.infoText}>{order.shipping_address}</Text>
          )}
          {order.shipping_city && (
            <Text style={styles.infoText}>{order.shipping_city}</Text>
          )}
          {order.shipping_postcode && (
            <Text style={styles.infoText}>{order.shipping_postcode}</Text>
          )}
          {order.shipping_phone && (
            <Text style={styles.infoText}>Phone: {order.shipping_phone}</Text>
          )}
        </View>
      )}

      {/* Order Summary */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Order Summary</Text>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Subtotal</Text>
          <Text style={styles.summaryValue}>£{Number(order.total || 0).toFixed(2)}</Text>
        </View>
        {order.discount_amount && order.discount_amount > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryDiscountLabel}>
              Discount {order.discount_code ? `(${order.discount_code})` : ''}
            </Text>
            <Text style={styles.summaryDiscountValue}>-£{Number(order.discount_amount || 0).toFixed(2)}</Text>
          </View>
        )}
        {order.points_used && order.points_used > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryDiscountLabel}>Points Redeemed</Text>
            <Text style={styles.summaryDiscountValue}>-£{Number(order.points_used || 0).toFixed(2)}</Text>
          </View>
        )}
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Pickup</Text>
          <Text style={styles.summaryValue}>Free</Text>
        </View>
        <View style={[styles.summaryRow, styles.summaryTotal]}>
          <Text style={styles.summaryTotalLabel}>Total</Text>
          <Text style={styles.summaryTotalValue}>£{Number(order.total || 0).toFixed(2)}</Text>
        </View>
        {order.points_earned && order.points_earned > 0 && (
          <View style={styles.pointsEarned}>
            <Ionicons name="gift" size={16} color={Colors.accent} />
            <Text style={styles.pointsEarnedText}>
              You earned £{Number(order.points_earned || 0).toFixed(2)} cashback on this order
            </Text>
          </View>
        )}
      </View>

      {/* QR Code Section */}
      {order && (
        <View style={styles.qrSection}>
          <Text style={styles.sectionTitle}>Order QR Code</Text>
          {loadingQR ? (
            <View style={styles.qrLoadingContainer}>
              <ActivityIndicator size="large" color={Colors.primary} />
              <Text style={styles.qrLoadingText}>Generating QR code...</Text>
            </View>
          ) : qrCodeUri ? (
            <View style={styles.qrContainer}>
              <Image source={{ uri: qrCodeUri }} style={styles.qrCode} />
              <Text style={styles.qrHint}>
                Show this QR code to the business when picking up your order
              </Text>
              <TouchableOpacity style={styles.regenerateButton} onPress={fetchQRCode}>
                <Text style={styles.regenerateButtonText}>Regenerate QR Code</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.qrEmptyContainer}>
              <Ionicons name="qr-code-outline" size={64} color={Colors.mutedForeground} />
              <Text style={styles.qrEmptyText}>Generate a QR code to show at pickup</Text>
              <TouchableOpacity style={styles.generateButton} onPress={fetchQRCode}>
                <Text style={styles.generateButtonText}>Generate QR Code</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    </ScrollViewToTop>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  errorText: {
    fontSize: Typography.sizes.base,
    color: Colors.destructive,
    textAlign: 'center',
  },
  header: {
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  orderId: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  statusCard: {
    padding: Spacing.md,
    backgroundColor: Colors.card,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    marginBottom: Spacing.sm,
  },
  statusText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    textTransform: 'capitalize',
  },
  orderDate: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  messageButtonText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.primaryForeground,
  },
  section: {
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.md,
  },
  orderItem: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  itemImage: {
    width: 80,
    height: 80,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.muted,
    marginRight: Spacing.md,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  itemDetails: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  itemTotal: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
  },
  infoText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  summaryCard: {
    margin: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  summaryTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  summaryLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  summaryValue: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
  },
  summaryDiscountLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.success,
  },
  summaryDiscountValue: {
    fontSize: Typography.sizes.sm,
    color: Colors.success,
    fontWeight: Typography.weights.semibold,
  },
  summaryTotal: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  summaryTotalLabel: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  summaryTotalValue: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  pointsEarned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  pointsEarnedText: {
    fontSize: Typography.sizes.sm,
    color: Colors.accent,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    margin: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    marginBottom: Spacing.xs,
  },
  alertText: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
  },
  retryButton: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  retryButtonText: {
    color: Colors.background,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.success + '20',
    borderLeftWidth: 4,
    borderLeftColor: Colors.success,
    padding: Spacing.md,
    margin: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  successText: {
    flex: 1,
    fontSize: Typography.sizes.base,
    color: Colors.success,
    fontWeight: Typography.weights.medium,
  },
  qrSection: {
    margin: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  qrLoadingContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.md,
  },
  qrLoadingText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  qrContainer: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  qrCode: {
    width: 256,
    height: 256,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  qrHint: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
  },
  regenerateButton: {
    marginTop: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  regenerateButtonText: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
    fontWeight: Typography.weights.medium,
  },
  qrEmptyContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.md,
  },
  qrEmptyText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    textAlign: 'center',
  },
  generateButton: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.md,
  },
  generateButtonText: {
    fontSize: Typography.sizes.base,
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
  serviceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  serviceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  serviceBadgeText: {
    fontSize: Typography.sizes.xs,
    color: Colors.primary,
    fontWeight: Typography.weights.medium,
  },
  bookingInfo: {
    marginTop: Spacing.sm,
    padding: Spacing.sm,
    backgroundColor: Colors.primary + '10',
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  bookingCard: {
    padding: Spacing.md,
    backgroundColor: Colors.primary + '10',
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  bookingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  bookingText: {
    flexShrink: 1,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    fontWeight: Typography.weights.medium,
  },
  bookingStatus: {
    marginTop: Spacing.xs,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  bookingStatusText: {
    fontSize: Typography.sizes.sm,
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
});

