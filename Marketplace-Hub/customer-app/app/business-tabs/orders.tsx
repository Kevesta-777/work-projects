import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { Order } from '@/types/product';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

export default function BusinessOrdersScreen() {
  const router = useRouter();
  const { isBusiness } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [statusDropdownOrderId, setStatusDropdownOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login');
      return;
    }
    fetchOrders();
  }, [isBusiness]);

  // Refetch when returning from order detail so list stays in sync (skip on first mount to avoid double fetch)
  useFocusEffect(
    useCallback(() => {
      if (!isBusiness || loading) return;
      fetchOrders();
    }, [isBusiness, loading])
  );

  const fetchOrders = async () => {
    try {
      const response = await apiClient.get<Order[]>('/orders');
      if (response.success && Array.isArray(response.data)) {
        setOrders(response.data);
      } else {
        setError(response.message || 'Failed to load orders');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchOrders();
  };

  const handleStatusUpdate = async (orderId: string, newStatus: string) => {
    setStatusDropdownOrderId(null);
    setUpdatingStatus(orderId);
    try {
      const response = await apiClient.put(`/orders/${orderId}/status`, { status: newStatus });
      if (response.success) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: newStatus as Order['status'] } : o))
        );
        Alert.alert('Success', 'Order status updated successfully');
      } else {
        Alert.alert('Error', response.message || 'Failed to update order status');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update order status');
    } finally {
      setUpdatingStatus(null);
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

  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const processingCount = orders.filter((o) => o.status === 'processing').length;
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + parseFloat(o.total.toString()), 0);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Orders</Text>
        <Text style={styles.subtitle}>Manage customer orders</Text>
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Stats */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <View style={styles.statHeader}>
            <Text style={styles.statTitle}>Total Orders</Text>
            <Ionicons name="receipt" size={20} color={Colors.mutedForeground} />
          </View>
          <Text style={styles.statValue}>{orders.length}</Text>
        </View>
        <View style={styles.statCard}>
          <View style={styles.statHeader}>
            <Text style={styles.statTitle}>Pending</Text>
            <Ionicons name="time" size={20} color={Colors.warning} />
          </View>
          <Text style={[styles.statValue, { color: Colors.warning }]}>{pendingCount}</Text>
        </View>
        <View style={styles.statCard}>
          <View style={styles.statHeader}>
            <Text style={styles.statTitle}>Processing</Text>
            <Ionicons name="hourglass" size={20} color={Colors.primary} />
          </View>
          <Text style={[styles.statValue, { color: Colors.primary }]}>{processingCount}</Text>
        </View>
        <View style={styles.statCard}>
          <View style={styles.statHeader}>
            <Text style={styles.statTitle}>Total Revenue</Text>
            <Ionicons name="cash" size={20} color={Colors.success} />
          </View>
          <Text style={[styles.statValue, { color: Colors.success }]}>£{Number(totalRevenue || 0).toFixed(2)}</Text>
        </View>
      </View>

      {/* Orders List */}
      <View style={styles.ordersSection}>
        {orders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="receipt-outline" size={64} color={Colors.mutedForeground} />
            <Text style={styles.emptyTitle}>No orders yet</Text>
            <Text style={styles.emptyText}>Orders from customers will appear here</Text>
          </View>
        ) : (
          orders.map((order) => (
            <TouchableOpacity
              key={order.id}
              style={styles.orderCard}
              onPress={() => router.push(`/business-tabs/orders/${order.id}`)}
            >
              <View style={styles.orderHeader}>
                <View style={styles.orderInfo}>
                  <Text style={styles.orderId}>Order #{order.id.slice(0, 8)}</Text>
                  <Text style={styles.orderDate}>
                    {new Date(order.created_at).toLocaleDateString()} • {new Date(order.created_at).toLocaleTimeString()}
                  </Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) + '20' }]}>
                  <Text style={[styles.statusText, { color: getStatusColor(order.status) }]}>
                    {getStatusLabel(order.status)}
                  </Text>
                </View>
              </View>

              <View style={styles.orderDetails}>
                <Text style={styles.orderCustomer}>
                  {(order as any).customer_name || 'Customer'} • {((order as any).item_count ?? order.items?.length ?? 0)} item{((order as any).item_count ?? order.items?.length ?? 0) !== 1 ? 's' : ''}
                </Text>
                <Text style={styles.orderTotal}>£{Number(order.total || 0).toFixed(2)}</Text>
              </View>

              <View style={styles.orderActions}>
                <TouchableOpacity
                  style={styles.viewButton}
                  onPress={() => router.push(`/business-tabs/orders/${order.id}`)}
                >
                  <Text style={styles.viewButtonText}>View Details</Text>
                  <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.statusDropdownTrigger}
                  onPress={() => setStatusDropdownOrderId(order.id)}
                  disabled={updatingStatus === order.id}
                >
                  {updatingStatus === order.id ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <>
                      <Text style={styles.statusDropdownTriggerText}>{getStatusLabel(order.status)}</Text>
                      <Ionicons name="chevron-down" size={16} color={Colors.primary} />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Status dropdown modal (one per list; which order is in state) */}
      <Modal
        visible={!!statusDropdownOrderId}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusDropdownOrderId(null)}
      >
        <TouchableWithoutFeedback onPress={() => setStatusDropdownOrderId(null)}>
          <View style={styles.dropdownOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.dropdownMenu}>
                <Text style={styles.dropdownMenuTitle}>Order status</Text>
                {statusDropdownOrderId &&
                  STATUS_OPTIONS.map((opt) => (
                    <TouchableOpacity
                      key={opt.value}
                      style={[
                        styles.dropdownOption,
                        orders.find((o) => o.id === statusDropdownOrderId)?.status === opt.value &&
                          styles.dropdownOptionSelected,
                      ]}
                      onPress={() => handleStatusUpdate(statusDropdownOrderId, opt.value)}
                    >
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          orders.find((o) => o.id === statusDropdownOrderId)?.status === opt.value &&
                            styles.dropdownOptionTextSelected,
                          opt.value === 'cancelled' && styles.dropdownOptionTextDestructive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {orders.find((o) => o.id === statusDropdownOrderId)?.status === opt.value && (
                        <Ionicons name="checkmark" size={20} color={Colors.primary} />
                      )}
                    </TouchableOpacity>
                  ))}
                <TouchableOpacity
                  style={styles.dropdownCancel}
                  onPress={() => setStatusDropdownOrderId(null)}
                >
                  <Text style={styles.dropdownCancelText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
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
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  statCard: {
    width: '47%',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  statTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.mutedForeground,
  },
  statValue: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  ordersSection: {
    padding: Spacing.md,
  },
  emptyContainer: {
    padding: Spacing.xxl,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  emptyText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    textAlign: 'center',
  },
  orderCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  orderInfo: {
    flex: 1,
  },
  orderId: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  orderDate: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  statusBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  statusText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    textTransform: 'capitalize',
  },
  orderDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  orderCustomer: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  orderTotal: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  orderActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  viewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
  },
  viewButtonText: {
    fontSize: Typography.sizes.sm,
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
  statusDropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
});

