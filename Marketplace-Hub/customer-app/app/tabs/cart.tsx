import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { CartItem } from '@/types/product';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';

interface CartServiceItem {
  id: string;
  service_id: string;
  quantity: number;
  name: string;
  price: number;
  images: string[];
  duration_minutes: number;
  business_name: string; // Formerly retailer_name
  retailer_name?: string; // Legacy support
}

export default function CartScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [serviceItems, setServiceItems] = useState<CartServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      loadCart();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated]);

  const loadCart = async () => {
    try {
      const [productsResponse, servicesResponse] = await Promise.all([
        apiClient.get<CartItem[]>('/cart'),
        apiClient.get<CartServiceItem[]>('/cart/services'),
      ]);
      
      if (productsResponse.success && Array.isArray(productsResponse.data)) {
        setItems(productsResponse.data);
      } else {
        setError(productsResponse.message || 'Failed to load cart');
      }

      if (servicesResponse.success && Array.isArray(servicesResponse.data)) {
        setServiceItems(servicesResponse.data);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveService = async (serviceId: string) => {
    try {
      const response = await apiClient.delete(`/cart/services/${serviceId}`);
      if (response.success) {
        loadCart();
      } else {
        Alert.alert('Error', response.message || 'Failed to remove service');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to remove service');
    }
  };

  const productSubtotal = items.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0);
  const serviceSubtotal = serviceItems.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0);
  const subtotal = productSubtotal + serviceSubtotal;

  const handleRemove = async (productId: string) => {
    try {
      const response = await apiClient.delete(`/cart/${productId}`);
      if (response.success) {
        loadCart();
      } else {
        Alert.alert('Error', response.message || 'Failed to remove item');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to remove item');
    }
  };

  const handleQuantityUpdate = async (productId: string, newQuantity: number) => {
    if (newQuantity < 1) {
      handleRemove(productId);
      return;
    }

    const item = items.find((i) => i.product_id === productId);
    if (item && newQuantity > (item.stock || 0)) {
      Alert.alert('Error', `Only ${item.stock} items available in stock`);
      return;
    }

    try {
      const response = await apiClient.put(`/cart/${productId}`, { quantity: newQuantity });
      if (response.success) {
        setError(null);
        loadCart();
      } else {
        Alert.alert('Error', response.message || 'Failed to update quantity');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update quantity');
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  // Show login prompt if not authenticated
  if (!isAuthenticated) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Your Cart</Text>
          <Text style={styles.subtitle}>Sign in to view and manage your cart.</Text>
        </View>
        
        <View style={styles.loginPromptContainer}>
          <Ionicons name="cart-outline" size={80} color={Colors.mutedForeground} />
          <Text style={styles.loginPromptTitle}>Sign in to continue</Text>
          <Text style={styles.loginPromptText}>
            Please sign in to view your cart items and proceed to checkout.
          </Text>
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => router.push('/auth/login?redirect=/tabs/cart')}
          >
            <Text style={styles.loginButtonText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Your Cart</Text>
        <Text style={styles.subtitle}>Review your items before checkout.</Text>
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {items.length === 0 && serviceItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="cart-outline" size={64} color={Colors.mutedForeground} />
          <Text style={styles.emptyText}>Cart is empty</Text>
          <TouchableOpacity
            style={styles.shopButton}
            onPress={() => router.push('/tabs')}
          >
            <Text style={styles.shopButtonText}>Continue Shopping</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollViewToTop style={styles.content}>
          {/* Products */}
          {items.map((item) => (
            <View
              key={item.id}
              style={styles.cartItem}
            >
              <TouchableOpacity
                style={styles.cartItemContent}
                onPress={() => router.push(`/product/${item.product_id}`)}
                activeOpacity={0.8}
              >
                <Image
                  source={{ uri: item.images?.[0] || 'https://via.placeholder.com/100' }}
                  style={styles.itemImage}
                />
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.name || 'Product'}
                  </Text>
                  <Text style={styles.itemBusiness}>
                    {item.business_name || 'Business'}
                  </Text>
                  <View style={styles.quantitySection}>
                    <Text style={styles.quantityLabel}>Quantity:</Text>
                    <View style={styles.quantityControls}>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={(e) => {
                          e.stopPropagation();
                          handleQuantityUpdate(item.product_id, item.quantity - 1);
                        }}
                        disabled={item.quantity <= 1}
                      >
                        <Ionicons name="remove" size={16} color={item.quantity <= 1 ? Colors.mutedForeground : Colors.foreground} />
                      </TouchableOpacity>
                      <TextInput
                        style={styles.quantityInput}
                        value={item.quantity.toString()}
                        onChangeText={(text) => {
                          const val = parseInt(text) || 1;
                          if (val >= 1 && val <= (item.stock || 1)) {
                            handleQuantityUpdate(item.product_id, val);
                          }
                        }}
                        onPressIn={(e) => e.stopPropagation()}
                        onFocus={(e) => e.stopPropagation()}
                        keyboardType="number-pad"
                        selectTextOnFocus
                      />
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={(e) => {
                          e.stopPropagation();
                          handleQuantityUpdate(item.product_id, item.quantity + 1);
                        }}
                        disabled={item.quantity >= (item.stock || 0)}
                      >
                        <Ionicons name="add" size={16} color={item.quantity >= (item.stock || 0) ? Colors.mutedForeground : Colors.foreground} />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.stockText}>
                      (Stock: {item.stock || 0})
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
              <View style={styles.itemActions}>
                <Text style={styles.itemPrice}>
                  £{(item.price * item.quantity).toFixed(2)}
                </Text>
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    handleRemove(item.product_id);
                  }}
                >
                  <Ionicons name="trash-outline" size={16} color={Colors.destructive} />
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {/* Services */}
          {serviceItems.map((item) => (
            <View
              key={item.id}
              style={styles.cartItem}
            >
              <View style={styles.cartItemContent}>
                <Image
                  source={{ uri: item.images?.[0] || 'https://via.placeholder.com/100' }}
                  style={styles.itemImage}
                />
                <View style={styles.itemInfo}>
                  <View style={styles.serviceHeader}>
                    <Text style={styles.itemName} numberOfLines={2}>
                      {item.name || 'Service'}
                    </Text>
                    <View style={styles.serviceBadge}>
                      <Ionicons name="calendar" size={12} color={Colors.primary} />
                      <Text style={styles.serviceBadgeText}>Service</Text>
                    </View>
                  </View>
                  <Text style={styles.itemBusiness}>
                    {item.business_name || item.retailer_name || 'Business'}
                  </Text>
                  <Text style={styles.serviceDuration}>
                    Duration: {item.duration_minutes} minutes
                  </Text>
                  <Text style={styles.bookingNote}>
                    Booking time will be selected at checkout
                  </Text>
                </View>
              </View>
              <View style={styles.itemActions}>
                <Text style={styles.itemPrice}>
                  £{(item.price * item.quantity).toFixed(2)}
                </Text>
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => handleRemoveService(item.service_id)}
                >
                  <Ionicons name="trash-outline" size={16} color={Colors.destructive} />
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {/* Order Summary */}
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Order Summary</Text>
            {items.length > 0 && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Products ({items.reduce((sum, item) => sum + item.quantity, 0)})
                </Text>
                <Text style={styles.summaryValue}>£{productSubtotal.toFixed(2)}</Text>
              </View>
            )}
            {serviceItems.length > 0 && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Services ({serviceItems.reduce((sum, item) => sum + item.quantity, 0)})
                </Text>
                <Text style={styles.summaryValue}>£{serviceSubtotal.toFixed(2)}</Text>
              </View>
            )}
            <View style={[styles.summaryRow, { paddingTop: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.border }]}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryValue}>£{subtotal.toFixed(2)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Delivery</Text>
              <Text style={styles.summaryValue}>£0.00 (pickup)</Text>
            </View>
            <View style={[styles.summaryRow, styles.summaryTotal]}>
              <Text style={styles.summaryTotalLabel}>Total</Text>
              <Text style={styles.summaryTotalValue}>£{subtotal.toFixed(2)}</Text>
            </View>
            <TouchableOpacity
              style={styles.checkoutButton}
              onPress={() => router.push('/checkout')}
              disabled={items.length === 0 && serviceItems.length === 0}
            >
              <Text style={styles.checkoutButtonText}>Proceed to Checkout</Text>
            </TouchableOpacity>
          </View>
        </ScrollViewToTop>
      )}
    </View>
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  emptyText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    marginTop: Spacing.md,
    marginBottom: Spacing.lg,
  },
  shopButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  shopButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  content: {
    flex: 1,
    padding: Spacing.md,
  },
  cartItem: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cartItemContent: {
    flexDirection: 'row',
    marginBottom: Spacing.sm,
  },
  itemImage: {
    width: 80,
    height: 80,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.muted,
  },
  itemInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  itemName: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  itemBusiness: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.sm,
  },
  quantitySection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  quantityLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.sm,
  },
  quantityButton: {
    padding: Spacing.xs,
  },
  quantityInput: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    paddingHorizontal: Spacing.sm,
    minWidth: 50,
    textAlign: 'center',
    borderWidth: 0,
  },
  stockText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  itemPrice: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
    marginBottom: Spacing.sm,
  },
  removeButton: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    marginTop: Spacing.xs,
  },
  removeButtonText: {
    fontSize: Typography.sizes.sm,
    color: Colors.destructive,
    fontWeight: Typography.weights.medium,
  },
  summaryCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.md,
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
  checkoutButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  checkoutButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  loginPromptContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  loginPromptTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginTop: Spacing.xl,
    marginBottom: Spacing.md,
  },
  loginPromptText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    lineHeight: 22,
  },
  loginButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    width: '100%',
    maxWidth: 300,
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  loginButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  signupButton: {
    backgroundColor: 'transparent',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    width: '100%',
    maxWidth: 300,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  signupButtonText: {
    color: Colors.primary,
    fontSize: Typography.sizes.base,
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
  serviceDuration: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xs,
  },
  bookingNote: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    fontStyle: 'italic',
  },
});

