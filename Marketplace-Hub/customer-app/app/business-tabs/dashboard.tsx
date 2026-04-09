import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { useTour } from '@/contexts/TourContext';
import { OnboardingChecklist } from '@/components/business/OnboardingChecklist';

interface DashboardStats {
  revenue: number;
  totalOrders: number;
  pendingOrders: number;
  totalProducts: number;
  approvedProducts: number;
  lowStockCount: number;
  recentOrders: Array<{
    id: string;
    customer_name: string;
    status: string;
    total: number;
    item_count: number;
  }>;
  topProducts: Array<{
    id: string;
    name: string;
    images: string[];
    order_count: number;
  }>;
}

export default function BusinessDashboardScreen() {
  const router = useRouter();
  const { isBusiness } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { TourGuideZone } = useTour();

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login');
      return;
    }
    fetchStats();
  }, [isBusiness]);

  const fetchStats = async () => {
    try {
      const response = await apiClient.get<DashboardStats>('/business/stats');
      if (response.success && response.data) {
        setStats(response.data);
      } else {
        setError(response.message || 'Failed to load dashboard');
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
    fetchStats();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ready':
      case 'complete':
        return Colors.success;
      case 'cancelled':
        return Colors.destructive;
      default:
        return Colors.primary;
    }
  };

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
        <Text style={styles.title}>Dashboard</Text>
        <Text style={styles.subtitle}>Overview of your store performance</Text>
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Onboarding Checklist */}
      <View style={styles.checklistContainer}>
        <OnboardingChecklist />
      </View>

      {stats && (
        <>
          {/* Stats Cards */}
          <TourGuideZone
            zone={2}
            text="This is your dashboard. See orders, revenue, and how your shop is performing."
            shape="rectangle"
          >
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Text style={styles.statTitle}>Total Revenue</Text>
                <Ionicons name="cash" size={20} color={Colors.mutedForeground} />
              </View>
              <Text style={styles.statValue}>£{Number(stats.revenue || 0).toFixed(2)}</Text>
              <Text style={styles.statSubtext}>All time revenue</Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Text style={styles.statTitle}>Orders</Text>
                <Ionicons name="receipt" size={20} color={Colors.mutedForeground} />
              </View>
              <Text style={styles.statValue}>{stats.totalOrders}</Text>
              <Text style={styles.statSubtext}>{stats.pendingOrders} pending</Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Text style={styles.statTitle}>Products</Text>
                <Ionicons name="cube" size={20} color={Colors.mutedForeground} />
              </View>
              <Text style={styles.statValue}>{stats.totalProducts}</Text>
              <Text style={styles.statSubtext}>{stats.approvedProducts} approved</Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Text style={styles.statTitle}>Active Products</Text>
                <Ionicons name="trending-up" size={20} color={Colors.mutedForeground} />
              </View>
              <Text style={styles.statValue}>{stats.approvedProducts}</Text>
              <Text style={styles.statSubtext}>
                {stats.lowStockCount} low stock alert{stats.lowStockCount !== 1 ? 's' : ''}
              </Text>
            </View>
          </View>
          </TourGuideZone>

          {/* Recent Orders */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Orders</Text>
              <TouchableOpacity onPress={() => router.push('/business-tabs/orders')}>
                <Text style={styles.seeAll}>See all</Text>
              </TouchableOpacity>
            </View>
            {stats.recentOrders && stats.recentOrders.length > 0 ? (
              <View style={styles.ordersList}>
                {stats.recentOrders.map((order) => (
                  <TouchableOpacity
                    key={order.id}
                    style={styles.orderCard}
                    onPress={() => router.push(`/business-tabs/orders/${order.id}`)}
                  >
                    <View style={styles.orderAvatar}>
                      <Text style={styles.orderAvatarText}>
                        {order.customer_name?.charAt(0).toUpperCase() || '?'}
                      </Text>
                    </View>
                    <View style={styles.orderInfo}>
                      <Text style={styles.orderId}>Order #{order.id.slice(0, 8)}</Text>
                      <Text style={styles.orderDetails}>
                        {order.customer_name || 'Customer'} • {order.item_count} item{order.item_count !== 1 ? 's' : ''}
                      </Text>
                    </View>
                    <View style={styles.orderActions}>
                      <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) + '20' }]}>
                        <Text style={[styles.statusText, { color: getStatusColor(order.status) }]}>
                          {order.status}
                        </Text>
                      </View>
                      <Text style={styles.orderTotal}>£{Number(order.total || 0).toFixed(2)}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <View style={styles.emptyContainer}>
                <Ionicons name="receipt-outline" size={48} color={Colors.mutedForeground} />
                <Text style={styles.emptyText}>No orders yet</Text>
              </View>
            )}
          </View>

          {/* Top Products */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Top Performing Products</Text>
            {stats.topProducts && stats.topProducts.length > 0 ? (
              <View style={styles.productsList}>
                {stats.topProducts.map((product) => (
                  <View key={product.id} style={styles.productCard}>
                    <Image
                      source={{ uri: product.images?.[0] || 'https://via.placeholder.com/48' }}
                      style={styles.productImage}
                    />
                    <View style={styles.productInfo}>
                      <Text style={styles.productName} numberOfLines={1}>
                        {product.name}
                      </Text>
                      <Text style={styles.productOrders}>
                        {product.order_count} order{product.order_count !== 1 ? 's' : ''} (30 days)
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.emptyContainer}>
                <Ionicons name="trending-up-outline" size={48} color={Colors.mutedForeground} />
                <Text style={styles.emptyText}>No product sales yet</Text>
              </View>
            )}
          </View>
        </>
      )}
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
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  statSubtext: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  section: {
    padding: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.md,
  },
  seeAll: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
  },
  ordersList: {
    gap: Spacing.md,
  },
  orderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  orderAvatar: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  orderAvatarText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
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
  orderDetails: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  orderActions: {
    alignItems: 'flex-end',
    gap: Spacing.xs,
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  statusText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    textTransform: 'capitalize',
  },
  orderTotal: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  productsList: {
    gap: Spacing.md,
  },
  productCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  productImage: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.muted,
    marginRight: Spacing.md,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  productOrders: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  emptyContainer: {
    padding: Spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    marginTop: Spacing.md,
  },
  checklistContainer: {
    paddingHorizontal: Spacing.lg,
  },
});

