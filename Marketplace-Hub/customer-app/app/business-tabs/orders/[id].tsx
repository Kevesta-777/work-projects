import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  Alert,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { Order } from '@/types/product';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { getOrCreateChatRoom } from '@/services/chatService';
import { initializeFirebaseAuth } from '@/lib/firebase';

export default function BusinessOrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { isBusiness, user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const [statusDropdownVisible, setStatusDropdownVisible] = useState(false);

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login');
      return;
    }
    if (id) {
      fetchOrder();
    }
  }, [id, isBusiness]);

  const fetchOrder = async () => {
    try {
      const response = await apiClient.get<Order>(`/orders/${id}`);
      if (response.success && response.data) {
        setOrder(response.data);
      } else {
        setError(response.message || 'Failed to load order');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (newStatus: string) => {
    if (!id) return;
    setStatusDropdownVisible(false);
    setUpdatingStatus(true);
    try {
      const response = await apiClient.put(`/orders/${id}/status`, { status: newStatus });
      if (response.success) {
        setOrder((prev) => prev ? { ...prev, status: newStatus as Order['status'] } : null);
        Alert.alert('Success', 'Order status updated successfully');
      } else {
        Alert.alert('Error', response.message || 'Failed to update order status');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update order status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const STATUS_OPTIONS: { value: Order['status']; label: string }[] = [
    { value: 'pending', label: 'Pending' },
    { value: 'processing', label: 'Processing' },
    { value: 'ready', label: 'Ready' },
    { value: 'complete', label: 'Complete' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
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
      case 'ready':
        return 'Ready';
      case 'complete':
        return 'Complete';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');
    }
  };

  const handleMessageCustomer = async () => {
    if (!order || !user) return;
    const customerId = order.user_id;
    const customerName = (order as any).customer_name || 'Customer';
    setStartingChat(true);
    try {
      await initializeFirebaseAuth();
      const roomId = await getOrCreateChatRoom(
        customerId,
        user.id,
        customerName,
        user.username || 'Business',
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
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Order Details</Text>
        <Text style={styles.orderId}>Order #{order.id.slice(0, 8)}</Text>
      </View>

      {/* Status + dropdown (matches web Select) */}
      <View style={styles.statusCard}>
        <View style={styles.statusRow}>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) + '20' }]}>
            <Text style={[styles.statusText, { color: getStatusColor(order.status) }]}>
              {getStatusLabel(order.status)}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.statusDropdownTrigger}
            onPress={() => setStatusDropdownVisible(true)}
            disabled={updatingStatus}
          >
            <Text style={styles.statusDropdownTriggerText}>Change status</Text>
            {updatingStatus ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Ionicons name="chevron-down" size={20} color={Colors.primary} />
            )}
          </TouchableOpacity>
        </View>
        <Text style={styles.orderDate}>
          Placed on {new Date(order.created_at).toLocaleDateString()} at {new Date(order.created_at).toLocaleTimeString()}
        </Text>
      </View>

      {/* Status dropdown modal */}
      <Modal
        visible={statusDropdownVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusDropdownVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setStatusDropdownVisible(false)}>
          <View style={styles.dropdownOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.dropdownMenu}>
                <Text style={styles.dropdownMenuTitle}>Order status</Text>
                {STATUS_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.dropdownOption,
                      order.status === opt.value && styles.dropdownOptionSelected,
                    ]}
                    onPress={() => handleStatusUpdate(opt.value)}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        order.status === opt.value && styles.dropdownOptionTextSelected,
                        opt.value === 'cancelled' && styles.dropdownOptionTextDestructive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {order.status === opt.value && (
                      <Ionicons name="checkmark" size={20} color={Colors.primary} />
                    )}
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={styles.dropdownCancel}
                  onPress={() => setStatusDropdownVisible(false)}
                >
                  <Text style={styles.dropdownCancelText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Customer Info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Customer Information</Text>
        <Text style={styles.infoText}>{(order as any).customer_name || 'Customer'}</Text>
        {(order as any).customer_email && (
          <Text style={styles.infoText}>{(order as any).customer_email}</Text>
        )}
      </View>

      {/* Message customer */}
      <TouchableOpacity
        style={styles.messageButton}
        onPress={handleMessageCustomer}
        disabled={startingChat}
      >
        {startingChat ? (
          <ActivityIndicator size="small" color={Colors.primaryForeground} />
        ) : (
          <>
            <Ionicons name="chatbubble-outline" size={22} color={Colors.primaryForeground} />
            <Text style={styles.messageButtonText}>Message customer</Text>
          </>
        )}
      </TouchableOpacity>

      {/* Order Items */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Order Items</Text>
        {order.items && order.items.map((item) => (
          <View key={item.id} style={styles.orderItem}>
            <Image
              source={{ uri: item.product?.images?.[0] || item.product?.image || 'https://via.placeholder.com/80' }}
              style={styles.itemImage}
            />
            <View style={styles.itemInfo}>
              <Text style={styles.itemName}>{item.product?.name || 'Product'}</Text>
              <Text style={styles.itemDetails}>
                Quantity: {item.quantity} × £{Number(item.price || 0).toFixed(2)}
              </Text>
            </View>
            <Text style={styles.itemTotal}>£{(Number(item.price || 0) * item.quantity).toFixed(2)}</Text>
          </View>
        ))}
      </View>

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
        <View style={[styles.summaryRow, styles.summaryTotal]}>
          <Text style={styles.summaryTotalLabel}>Total</Text>
          <Text style={styles.summaryTotalValue}>£{Number(order.total || 0).toFixed(2)}</Text>
        </View>
      </View>

    </ScrollView>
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
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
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
  statusDropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  statusDropdownTriggerText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
  },
  dropdownOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  dropdownMenu: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    maxWidth: 320,
    width: '100%',
    alignSelf: 'center',
  },
  dropdownMenuTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.md,
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.xs,
  },
  dropdownOptionSelected: {
    backgroundColor: Colors.primary + '15',
  },
  dropdownOptionText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  dropdownOptionTextSelected: {
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
  },
  dropdownOptionTextDestructive: {
    color: Colors.destructive,
  },
  dropdownCancel: {
    paddingVertical: Spacing.md,
    marginTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    alignItems: 'center',
  },
  dropdownCancelText: {
    fontSize: Typography.sizes.base,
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
  infoText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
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
});

