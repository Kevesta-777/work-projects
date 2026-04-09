import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { CartItem, UserPoints } from '@/types/product';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';
import { MobileDateTimePicker } from '@/components/DateTimePicker';

// Conditionally import useStripe to avoid errors if native module isn't available
let useStripeHook: any = null;
try {
  const stripeModule = require('@stripe/stripe-react-native');
  useStripeHook = stripeModule.useStripe;
} catch (error) {
  console.warn('Stripe React Native hooks not available. Native checkout will be disabled.');
}

interface OrderGroup {
  business_id: string; // Formerly retailer_id
  business_name: string; // Formerly retailer_name
  retailer_id?: string; // Legacy support
  retailer_name?: string; // Legacy support
  items: CartItem[];
  subtotal: number;
}

interface ServiceGroup {
  business_id: string; // Formerly retailer_id
  business_name: string; // Formerly retailer_name
  retailer_id?: string; // Legacy support
  retailer_name?: string; // Legacy support
  items: CartServiceItem[];
  subtotal: number;
}

interface CartServiceItem {
  id: string;
  service_id: string;
  quantity: number;
  name: string;
  price: number;
  images: string[];
  category: string;
  duration_minutes: number;
  business_name: string; // Formerly retailer_name
  business_id: string; // Formerly retailer_id
  retailer_name?: string; // Legacy support
  retailer_id?: string; // Legacy support
}

export default function CheckoutScreen() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();
  const stripe = useStripeHook ? useStripeHook() : null;
  const [items, setItems] = useState<CartItem[]>([]);
  const [serviceItems, setServiceItems] = useState<CartServiceItem[]>([]);
  const [userPoints, setUserPoints] = useState<UserPoints | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [stripePublishableKey, setStripePublishableKey] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    fullName: user?.username || '',
    email: user?.email || '',
    pickupInstructions: '',
  });
  const [discountCode, setDiscountCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{ code: string; amount: number } | null>(null);
  const [validatingDiscount, setValidatingDiscount] = useState(false);
  const [pointsToRedeem, setPointsToRedeem] = useState(0);
  // Support per-business bookings for services
  const [businessBookings, setBusinessBookings] = useState<Record<string, { date: string; time: string }>>({});
  // Backward compatibility: single booking (for when all services are from one business)
  const [bookingDate, setBookingDate] = useState<string>('');
  const [bookingTime, setBookingTime] = useState<string>('');
  const [lockingSlot, setLockingSlot] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace('/auth/login');
      return;
    }
    // Update form data when user is available
    if (user) {
      setFormData(prev => ({
        ...prev,
        fullName: prev.fullName || user.username || '',
        email: prev.email || user.email || '',
      }));
    }
    loadData();
    loadStripeKey();
  }, [isAuthenticated, user]);

  const loadStripeKey = async () => {
    try {
      const response = await apiClient.get<{ publishableKey: string }>('/stripe/publishable-key');
      if (response.success && response.data) {
        setStripePublishableKey(response.data.publishableKey);
      }
    } catch (err) {
      console.error('Failed to load Stripe publishable key:', err);
    }
  };

  const loadData = async () => {
    try {
      const [cartResponse, serviceCartResponse, pointsResponse] = await Promise.all([
        apiClient.get<CartItem[]>('/cart'),
        apiClient.get<CartServiceItem[]>('/cart/services'),
        apiClient.get<UserPoints>('/user/points'),
      ]);

      if (cartResponse.success && Array.isArray(cartResponse.data)) {
        setItems(cartResponse.data);
      }
      if (serviceCartResponse.success && Array.isArray(serviceCartResponse.data)) {
        // Ensure business_id is present in each service item
        const services = (serviceCartResponse.data || []).map((item: any) => ({
          ...item,
          business_id: item.business_id || item.businessId || item.retailer_id || item.retailerId || '',
          retailer_id: item.business_id || item.businessId || item.retailer_id || item.retailerId || '', // Legacy support
        }));
        setServiceItems(services);
      }
      if (pointsResponse.success && pointsResponse.data) {
        setUserPoints(pointsResponse.data);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleValidateDiscount = async () => {
    if (!discountCode.trim()) return;

    setValidatingDiscount(true);
    try {
      const total = orderGroups.reduce((sum, group) => sum + group.subtotal, 0)
        + serviceGroups.reduce((sum, group) => sum + group.subtotal, 0);
      const businessIds = [
        ...new Set([
          ...orderGroups.map((g) => g.business_id),
          ...serviceGroups.map((g) => g.business_id),
        ]),
      ].filter(Boolean);
      const businessTotals: Record<string, number> = {};
      orderGroups.forEach((g) => {
        businessTotals[g.business_id] = (businessTotals[g.business_id] || 0) + g.subtotal;
      });
      serviceGroups.forEach((g) => {
        businessTotals[g.business_id] = (businessTotals[g.business_id] || 0) + g.subtotal;
      });
      const response = await apiClient.post<{
        valid: boolean;
        discount?: { amount: number };
        message?: string;
      }>('/discount-codes/validate', {
        code: discountCode.trim(),
        orderTotal: total,
        businessIds,
        businessTotals,
      });

      if (response.success && response.data?.valid && response.data?.discount) {
        setAppliedDiscount({
          code: discountCode.trim().toUpperCase(),
          amount: response.data.discount.amount,
        });
        Alert.alert('Success', `You saved £${response.data.discount.amount.toFixed(2)}!`);
      } else {
        Alert.alert('Invalid Code', response.data?.message || 'This discount code is not valid');
      }
    } catch (err: any) {
      Alert.alert('Error', 'Failed to validate discount code');
    } finally {
      setValidatingDiscount(false);
    }
  };

  const handleRemoveDiscount = () => {
    setAppliedDiscount(null);
    setDiscountCode('');
  };

  const handleMaxPoints = () => {
    if (userPoints && userPoints.balance > 0) {
      const total = orderGroups.reduce((sum, group) => sum + group.subtotal, 0);
      const discountAmount = appliedDiscount?.amount || 0;
      const maxRedeemable = Math.min(userPoints.balance, total - discountAmount);
      setPointsToRedeem(maxRedeemable);
    }
  };

  const orderGroups: OrderGroup[] = items.reduce((groups, item) => {
    const businessId = item.business_id;
    const existingGroup = groups.find((g) => (g.business_id || g.retailer_id) === businessId);

    if (existingGroup) {
      existingGroup.items.push(item);
      existingGroup.subtotal += item.price * item.quantity;
    } else {
      groups.push({
        business_id: businessId,
        business_name: item.business_name || 'Business',
        retailer_id: businessId, // Legacy support
        retailer_name: item.business_name || 'Business', // Legacy support
        items: [item],
        subtotal: item.price * item.quantity,
      });
    }

    return groups;
  }, [] as OrderGroup[]);

  // Group services by business
  const serviceGroups = serviceItems.reduce((groups, item) => {
    const businessId = (item.business_id || item.retailer_id) ?? '';
    const existingGroup = groups.find((g) => (g.business_id || g.retailer_id) === businessId);

    if (existingGroup) {
      existingGroup.items.push(item);
      existingGroup.subtotal += item.price * item.quantity;
    } else {
      groups.push({
        business_id: businessId,
        business_name: item.business_name || item.retailer_name || 'Business',
        retailer_id: businessId, // Legacy support
        retailer_name: item.business_name || item.retailer_name || 'Business', // Legacy support
        items: [item],
        subtotal: item.price * item.quantity,
      });
    }

    return groups;
  }, [] as ServiceGroup[]);  // Changed from OrderGroup[] to ServiceGroup[]

  // Calculate service subtotal
  const serviceSubtotal = serviceItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const subtotal = orderGroups.reduce((sum, group) => sum + group.subtotal, 0) + serviceSubtotal;
  const discountAmount = appliedDiscount?.amount || 0;
  const pointsDiscount = pointsToRedeem || 0;
  const total = Math.max(0, subtotal - discountAmount - pointsDiscount);

  // All businesses in cart (products and/or services) that need a date/time (booking for services, pickup for products)
  const allCheckoutBusinessIds = new Set([
    ...orderGroups.map(g => g.business_id || g.retailer_id).filter((id): id is string => id != null),
    ...serviceGroups.map(g => g.business_id || g.retailer_id).filter((id): id is string => id != null),
  ]);
  const checkoutBusinesses = Array.from(allCheckoutBusinessIds).map(businessId => {
    const orderGroup = orderGroups.find(g => (g.business_id || g.retailer_id) === businessId);
    const serviceGroup = serviceGroups.find(g => (g.business_id || g.retailer_id) === businessId);
    const hasProducts = !!orderGroup;
    const hasServices = !!serviceGroup;
    const durationMinutes = serviceGroup
      ? Math.max(...serviceGroup.items.map(item => item.duration_minutes))
      : 30; // 30 min pickup window for products
    const businessName = (orderGroup || serviceGroup)?.business_name || (orderGroup || serviceGroup)?.retailer_name || 'Business';
    return { businessId, businessName, hasProducts, hasServices, durationMinutes };
  });

  // Legacy: service-only booking (for backward compatibility)
  const uniqueServiceBusinesses = new Set(
    serviceItems
      .map(item => item.business_id || item.retailer_id)
      .filter((id): id is string => id != null)
  );
  const isSingleBusinessServices = uniqueServiceBusinesses.size === 1;
  const serviceBusinessId = isSingleBusinessServices ? (serviceItems[0]?.business_id || serviceItems[0]?.retailer_id) : '';
  const maxDuration = serviceItems.length > 0
    ? Math.max(...serviceItems.map(item => item.duration_minutes))
    : 60;

  const processPaymentIntent = async (paymentIntent: { orderId: string; clientSecret: string; paymentIntentId: string }, hasMorePayments: boolean = false) => {
    if (!stripe) {
      throw new Error('Stripe is not available');
    }

    // Initialize payment sheet
    const { error: initError } = await stripe.initPaymentSheet({
      merchantDisplayName: 'Localito',
      paymentIntentClientSecret: paymentIntent.clientSecret,
      defaultBillingDetails: {
        name: formData.fullName,
        email: formData.email,
      },
    });

    if (initError) {
      throw new Error(initError.message || 'Failed to initialize payment');
    }

    // Present payment sheet
    const { error: presentError } = await stripe.presentPaymentSheet();

    if (presentError) {
      if (presentError.code !== 'Canceled') {
        throw new Error(presentError.message || 'Payment failed');
      }
      // If canceled, user can try again
      return;
    }

    // Payment succeeded
    let successMessage = 'Payment successful! Your order has been confirmed.';
    if (hasMorePayments) {
      successMessage += '\n\nYou have more payments to complete.';
    } else if (serviceItems.length > 0) {
      if (Object.keys(businessBookings).length > 0) {
        const bookingCount = Object.keys(businessBookings).length;
        successMessage = `Payment successful! Your order has been confirmed.\n\nYour ${bookingCount} service ${bookingCount > 1 ? 'bookings' : 'booking'} ${bookingCount > 1 ? 'have' : 'has'} been confirmed.\n\nYou'll receive a confirmation email shortly.`;
      } else if (bookingDate && bookingTime) {
        successMessage = `Payment successful! Your order has been confirmed.\n\nYour service is booked for ${new Date(bookingDate).toLocaleDateString('en-GB', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })} at ${bookingTime}.\n\nYou'll receive a confirmation email shortly.`;
      }
    } else if (items.length > 0 && Object.keys(businessBookings).length > 0) {
      const first = Object.values(businessBookings)[0] as { date: string; time: string };
      if (first?.date && first?.time) {
        successMessage = `Payment successful! Your order has been confirmed.\n\nPickup: ${new Date(first.date).toLocaleDateString('en-GB', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        })} at ${first.time}.\n\nYou'll receive a confirmation email shortly.`;
      }
    }

    return new Promise<void>((resolve) => {
      Alert.alert('Success', successMessage, [
        { 
          text: 'OK', 
          onPress: async () => {
            // Check for remaining payment intents
            if (hasMorePayments) {
              try {
                const AsyncStorage = require('@react-native-async-storage/async-storage').default;
                const remainingIntentsStr = await AsyncStorage.getItem('pendingPaymentIntents');
                if (remainingIntentsStr) {
                  const remainingIntents = JSON.parse(remainingIntentsStr);
                  if (remainingIntents.length > 0) {
                    const nextIntent = remainingIntents[0];
                    const updatedRemaining = remainingIntents.slice(1);
                    
                    // Update stored intents
                    if (updatedRemaining.length > 0) {
                      await AsyncStorage.setItem('pendingPaymentIntents', JSON.stringify(updatedRemaining));
                    } else {
                      await AsyncStorage.removeItem('pendingPaymentIntents');
                    }
                    
                    // Update completed orders
                    const completedOrderIds = JSON.parse(await AsyncStorage.getItem('completedOrderIds') || '[]');
                    completedOrderIds.push(paymentIntent.orderId);
                    await AsyncStorage.setItem('completedOrderIds', JSON.stringify(completedOrderIds));
                    
                    // Process next payment
                    setProcessingPayment(true);
                    try {
                      await processPaymentIntent(nextIntent, updatedRemaining.length > 0);
                    } catch (error: any) {
                      Alert.alert('Payment Error', error.message || 'Payment processing failed');
                    } finally {
                      setProcessingPayment(false);
                    }
                    resolve();
                    return;
                  }
                }
                // All payments complete
                await AsyncStorage.removeItem('pendingPaymentIntents');
                await AsyncStorage.removeItem('completedOrderIds');
              } catch (storageError) {
                console.error('Error processing remaining payments:', storageError);
              }
            }
            router.replace(`/order/${paymentIntent.orderId}?success=true`);
            resolve();
          }
        },
      ]);
    });
  };

  const handlePlaceOrder = async () => {
    if (items.length === 0 && serviceItems.length === 0) {
      Alert.alert('Error', 'Your cart is empty');
      return;
    }

    if (!formData.fullName || !formData.email) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    // Validate date/time for all businesses (services = booking, products = pickup)
    const missingSlots: string[] = [];
    for (const { businessId, businessName, hasServices } of checkoutBusinesses) {
      const booking = businessBookings[businessId];
      const hasSlot = booking?.date && booking?.time;
      const legacySlot = isSingleBusinessServices && checkoutBusinesses.length === 1 && bookingDate && bookingTime;
      if (!hasSlot && !legacySlot) {
        const label = hasServices ? 'booking' : 'pickup';
        missingSlots.push(`${businessName} (${label})`);
      }
    }
    if (missingSlots.length > 0) {
      Alert.alert('Error', `Please select a date and time for: ${missingSlots.join(', ')}`);
      return;
    }

    // Lock service booking slots before placing order (product pickup slots are not locked)
    if (serviceItems.length > 0) {
      setLockingSlot(true);
      try {
        for (const businessId of uniqueServiceBusinesses) {
          let bookingDateToUse: string;
          let bookingTimeToUse: string;

          if (businessBookings[businessId]) {
            bookingDateToUse = businessBookings[businessId].date;
            bookingTimeToUse = businessBookings[businessId].time;
          } else if (isSingleBusinessServices && bookingDate && bookingTime) {
            bookingDateToUse = bookingDate;
            bookingTimeToUse = bookingTime;
          } else {
            throw new Error(`Booking date and time required for business ${businessId}`);
          }

          const lockResponse = await apiClient.post('/bookings/lock', {
            businessId: businessId,
            retailerId: businessId,
            date: bookingDateToUse,
            time: bookingTimeToUse,
          });

          if (!lockResponse.success) {
            const businessName = serviceGroups.find(g => (g.business_id || g.retailer_id) === businessId)?.business_name || serviceGroups.find(g => (g.business_id || g.retailer_id) === businessId)?.retailer_name || 'this business';
            throw new Error(lockResponse.message || `The selected time slot is no longer available for ${businessName}. Please choose another time.`);
          }
        }
      } catch (err: any) {
        Alert.alert('Error', err.message || 'Failed to lock booking slot');
        setLockingSlot(false);
        return;
      } finally {
        setLockingSlot(false);
      }
    }

    if (!stripePublishableKey) {
      Alert.alert('Error', 'Payment system not available. Please try again later.');
      return;
    }

    setPlacingOrder(true);
    setError(null);

    try {
      // Send date/time for every business (booking for services, pickup for products)
      const bookingData: any = {};
      if (Object.keys(businessBookings).length > 0) {
        bookingData.businessBookings = businessBookings;
      } else if (checkoutBusinesses.length === 1 && bookingDate && bookingTime) {
        bookingData.bookingDate = bookingDate;
        bookingData.bookingTime = bookingTime;
      }

      // Step 1: Create order and get payment intents
      const response = await apiClient.post<{
        orders: Array<{ id: string }>;
        paymentIntents?: Array<{ orderId: string; clientSecret: string; paymentIntentId: string }>;
        checkoutSessions?: Array<{ checkoutUrl: string }>;
      }>('/orders', {
        pickupInstructions: formData.pickupInstructions || null,
        discountCode: appliedDiscount?.code || null,
        pointsToRedeem: pointsToRedeem > 0 ? pointsToRedeem : null,
        ...bookingData,
      });

      if (!response.success || !response.data) {
        throw new Error(response.message || 'Failed to create order');
      }

      // Step 2: Handle payment if required
      if (response.data.paymentIntents && response.data.paymentIntents.length > 0) {
        // Use native Stripe Payment Sheet if available
        if (!stripe) {
          // Fallback: If Stripe native module isn't available, show error
          Alert.alert(
            'Payment Required',
            'Native payment is not available. Please rebuild the app with development client to enable Stripe payments.',
            [
              {
                text: 'OK',
                onPress: () => {
                  setPlacingOrder(false);
                }
              }
            ]
          );
          return;
        }

        // Handle multiple payment intents (multiple businesses)
        const paymentIntents = response.data.paymentIntents;
        const firstPaymentIntent = paymentIntents[0];
        
        // Store remaining payment intents if there are multiple
        if (paymentIntents.length > 1) {
          const remainingIntents = paymentIntents.slice(1);
          // Store in AsyncStorage for sequential processing
          try {
            const AsyncStorage = require('@react-native-async-storage/async-storage').default;
            await AsyncStorage.setItem('pendingPaymentIntents', JSON.stringify(remainingIntents));
            await AsyncStorage.setItem('completedOrderIds', JSON.stringify([]));
          } catch (storageError) {
            console.error('Failed to store pending payment intents:', storageError);
          }
        }
        
        setPlacingOrder(false);
        setProcessingPayment(true);

        try {
          // Process first payment
          await processPaymentIntent(firstPaymentIntent, paymentIntents.length > 1);
        } catch (paymentError: any) {
          Alert.alert('Payment Error', paymentError.message || 'Payment processing failed');
        } finally {
          setProcessingPayment(false);
        }
      } else if (response.data.checkoutSessions && response.data.checkoutSessions.length > 0) {
        // Fallback to web checkout if payment intents not available
        Alert.alert('Info', 'Redirecting to payment...');
        // This shouldn't happen for mobile, but handle it just in case
        setPlacingOrder(false);
      } else {
        // No payment required (shouldn't happen for normal orders)
        Alert.alert('Success', 'Order placed successfully!', [
          { text: 'OK', onPress: () => router.replace('/tabs/orders') },
        ]);
        setPlacingOrder(false);
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to place order');
      setPlacingOrder(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (items.length === 0 && serviceItems.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>Your cart is empty</Text>
        <TouchableOpacity
          style={styles.continueButton}
          onPress={() => router.replace('/tabs')}
        >
          <Text style={styles.continueButtonText}>Continue Shopping</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollViewToTop style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Checkout</Text>
        <Text style={styles.subtitle}>Review your order and complete your purchase.</Text>
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <View style={styles.content}>
        {/* Contact Details */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Contact details</Text>
          <View style={styles.formRow}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Full name *</Text>
              <TextInput
                style={styles.input}
                placeholder="Jane Doe"
                value={formData.fullName}
                onChangeText={(text) => setFormData({ ...formData, fullName: text })}
              />
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Email *</Text>
              <TextInput
                style={styles.input}
                placeholder="jane@example.com"
                value={formData.email}
                onChangeText={(text) => setFormData({ ...formData, email: text })}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Pickup instructions (optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Any special instructions for pickup"
              value={formData.pickupInstructions}
              onChangeText={(text) => setFormData({ ...formData, pickupInstructions: text })}
              multiline
              numberOfLines={3}
            />
            <Text style={styles.helperText}>
              Add any special instructions for when you pick up your order
            </Text>
          </View>
        </View>

        {/* Discount Code */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="pricetag" size={20} color={Colors.primary} />
            <Text style={styles.cardTitle}>Discount Code</Text>
          </View>
          {appliedDiscount ? (
            <View style={styles.discountApplied}>
              <View style={styles.discountInfo}>
                <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
                <View>
                  <Text style={styles.discountCode}>Code: {appliedDiscount.code}</Text>
                  <Text style={styles.discountAmount}>
                    You saved £{appliedDiscount.amount.toFixed(2)}
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={handleRemoveDiscount}>
                <Ionicons name="close" size={20} color={Colors.foreground} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.discountInput}>
              <TextInput
                style={styles.input}
                placeholder="Enter discount code"
                value={discountCode}
                onChangeText={(text) => setDiscountCode(text.toUpperCase())}
                onSubmitEditing={handleValidateDiscount}
              />
              <TouchableOpacity
                style={[styles.applyButton, !discountCode.trim() && styles.applyButtonDisabled]}
                onPress={handleValidateDiscount}
                disabled={validatingDiscount || !discountCode.trim()}
              >
                {validatingDiscount ? (
                  <ActivityIndicator size="small" color={Colors.primaryForeground} />
                ) : (
                  <Text style={styles.applyButtonText}>Apply</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Date & time: booking for services, pickup for products */}
        {checkoutBusinesses.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="calendar" size={20} color={Colors.primary} />
              <Text style={styles.cardTitle}>Select Date & Time</Text>
            </View>
            <Text style={[styles.helperText, { marginBottom: Spacing.md }]}>
              Choose a booking time for services and a pickup time for products.
            </Text>
            {checkoutBusinesses.map(({ businessId, businessName, hasProducts, hasServices, durationMinutes }) => {
              const businessBooking = businessBookings[businessId] || { date: '', time: '' };
              const label = hasProducts && hasServices
                ? 'Products & services'
                : hasServices
                  ? 'Services'
                  : 'Product pickup';
              return (
                <View key={businessId} style={[styles.card, { marginTop: Spacing.md, borderLeftWidth: 4, borderLeftColor: Colors.primary }]}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>{businessName}</Text>
                    <Text style={styles.helperText}>{label}</Text>
                  </View>
                  <MobileDateTimePicker
                    retailerId={businessId}
                    durationMinutes={durationMinutes}
                    onSelect={(date, time) => {
                      setBusinessBookings(prev => ({
                        ...prev,
                        [businessId]: { date, time }
                      }));
                      if (checkoutBusinesses.length === 1) {
                        setBookingDate(date);
                        setBookingTime(time);
                      }
                    }}
                    selectedDate={businessBooking.date}
                    selectedTime={businessBooking.time}
                  />
                </View>
              );
            })}
          </View>
        )}

        {/* Points Redemption */}
        {userPoints && userPoints.balance > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="gift" size={20} color={Colors.primary} />
              <Text style={styles.cardTitle}>Redeem Points</Text>
            </View>
            <View style={styles.pointsInfo}>
              <View>
                <Text style={styles.pointsLabel}>Available Points</Text>
                <Text style={styles.pointsValue}>£{userPoints.balance.toFixed(2)} available</Text>
              </View>
              <View style={styles.pointsBadge}>
                <Text style={styles.pointsBadgeText}>£{userPoints.balance.toFixed(2)}</Text>
              </View>
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Amount to redeem (£)</Text>
              <View style={styles.pointsInput}>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  value={pointsToRedeem > 0 ? pointsToRedeem.toString() : ''}
                  onChangeText={(text) => {
                    const value = parseFloat(text) || 0;
                    const max = Math.min(userPoints.balance, subtotal - discountAmount);
                    setPointsToRedeem(Math.min(value, max));
                  }}
                />
                <TouchableOpacity style={styles.maxButton} onPress={handleMaxPoints}>
                  <Text style={styles.maxButtonText}>Max</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.helperText}>
                Maximum: £{Math.min(userPoints.balance, subtotal - discountAmount).toFixed(2)}
              </Text>
            </View>
          </View>
        )}

        {/* Order Summary */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Order summary</Text>
          
          {/* Products */}
          {orderGroups.map((group) => {
            const businessId = (group.business_id || group.retailer_id) ?? '';
            const businessBooking = businessBookings[businessId] || (checkoutBusinesses.length === 1 && bookingDate && bookingTime ? { date: bookingDate, time: bookingTime } : { date: '', time: '' });
            return (
              <View key={businessId} style={styles.orderGroup}>
                <Text style={styles.businessName}>{group.business_name || group.retailer_name}</Text>
                {group.items.map((item) => (
                  <View key={item.id} style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>
                      {item.name} × {item.quantity}
                    </Text>
                    <Text style={styles.summaryValue}>£{(item.price * item.quantity).toFixed(2)}</Text>
                  </View>
                ))}
                {businessBooking?.date && businessBooking?.time && (
                  <View style={styles.bookingInfo}>
                    <Text style={styles.bookingLabel}>Pickup:</Text>
                    <Text style={styles.bookingText}>
                      {new Date(businessBooking.date).toLocaleDateString('en-GB', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })} at {businessBooking.time}
                    </Text>
                  </View>
                )}
              </View>
            );
          })}

          {/* Services */}
          {serviceGroups.map((group) => {
            const businessId = (group.business_id || group.retailer_id) ?? '';
            const businessBooking = businessBookings[businessId] ||
              (isSingleBusinessServices && bookingDate && bookingTime ? { date: bookingDate, time: bookingTime } : { date: '', time: '' });
            
            return (
              <View key={businessId} style={styles.orderGroup}>
                <Text style={styles.businessName}>Services - {group.business_name || group.retailer_name}</Text>
                {group.items.map((item) => (
                  <View key={item.id} style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>
                      {item.name} × {item.quantity} ({item.duration_minutes} min)
                    </Text>
                    <Text style={styles.summaryValue}>£{(item.price * item.quantity).toFixed(2)}</Text>
                  </View>
                ))}
                {businessBooking && businessBooking.date && businessBooking.time && (
                  <View style={styles.bookingInfo}>
                    <Text style={styles.bookingLabel}>Booking:</Text>
                    <Text style={styles.bookingText}>
                      {new Date(businessBooking.date).toLocaleDateString('en-GB', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })} at {businessBooking.time}
                    </Text>
                  </View>
                )}
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Subtotal</Text>
                  <Text style={styles.summaryValue}>£{group.subtotal.toFixed(2)}</Text>
                </View>
              </View>
            );
          })}

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              Items ({items.reduce((sum, item) => sum + item.quantity, 0) + serviceItems.reduce((sum, item) => sum + item.quantity, 0)})
            </Text>
            <Text style={styles.summaryValue}>£{subtotal.toFixed(2)}</Text>
          </View>
          {appliedDiscount && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryDiscountLabel}>
                Discount ({appliedDiscount.code})
              </Text>
              <Text style={styles.summaryDiscountValue}>-£{discountAmount.toFixed(2)}</Text>
            </View>
          )}
          {pointsToRedeem > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryDiscountLabel}>Points redeemed</Text>
              <Text style={styles.summaryDiscountValue}>-£{pointsToRedeem.toFixed(2)}</Text>
            </View>
          )}
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Pickup</Text>
            <Text style={styles.summaryValue}>Free</Text>
          </View>
          <View style={[styles.summaryRow, styles.summaryTotal]}>
            <Text style={styles.summaryTotalLabel}>Total</Text>
            <Text style={styles.summaryTotalValue}>£{total.toFixed(2)}</Text>
          </View>
          {userPoints && userPoints.balance > 0 && (
            <Text style={styles.cashbackText}>
              You&apos;ll earn £{(total * 0.01).toFixed(2)} cashback (1%) on this order
            </Text>
          )}
          <TouchableOpacity
            style={[styles.placeOrderButton, (placingOrder || processingPayment || lockingSlot || !formData.fullName || !formData.email || checkoutBusinesses.some(b => !businessBookings[b.businessId]?.date || !businessBookings[b.businessId]?.time) && !(checkoutBusinesses.length === 1 && bookingDate && bookingTime)) && styles.placeOrderButtonDisabled]}
            onPress={handlePlaceOrder}
            disabled={
              placingOrder ||
              processingPayment ||
              lockingSlot ||
              !formData.fullName ||
              !formData.email ||
              (checkoutBusinesses.some(b => !businessBookings[b.businessId]?.date || !businessBookings[b.businessId]?.time) &&
                !(checkoutBusinesses.length === 1 && bookingDate && bookingTime))
            }
          >
            {(placingOrder || processingPayment || lockingSlot) ? (
              <ActivityIndicator color={Colors.primaryForeground} />
            ) : (
              <Text style={styles.placeOrderButtonText}>
                {lockingSlot ? 'Reserving slot...' : 'Place order'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.lg,
  },
  continueButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  continueButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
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
  subtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  errorContainer: {
    margin: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.destructive + '20',
    borderRadius: BorderRadius.md,
  },
  errorText: {
    color: Colors.destructive,
    fontSize: Typography.sizes.sm,
  },
  content: {
    padding: Spacing.md,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  cardTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  formRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  formGroup: {
    flex: 1,
    marginBottom: Spacing.md,
  },
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    backgroundColor: Colors.background,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  helperText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
  },
  discountInput: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  discountApplied: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.success + '20',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.success,
  },
  discountInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  discountCode: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.success,
  },
  discountAmount: {
    fontSize: Typography.sizes.sm,
    color: Colors.success,
  },
  applyButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
  },
  applyButtonDisabled: {
    opacity: 0.5,
  },
  applyButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  pointsInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.secondary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  pointsLabel: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
  },
  pointsValue: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  pointsBadge: {
    backgroundColor: Colors.secondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  pointsBadgeText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  pointsInput: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  maxButton: {
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
  },
  maxButtonText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  summaryCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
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
  cashbackText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  placeOrderButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  placeOrderButtonDisabled: {
    opacity: 0.6,
  },
  placeOrderButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  orderGroup: {
    marginBottom: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  businessName: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  bookingInfo: {
    marginTop: Spacing.xs,
    paddingTop: Spacing.xs,
  },
  bookingLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xs,
  },
  bookingText: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
  },
});

