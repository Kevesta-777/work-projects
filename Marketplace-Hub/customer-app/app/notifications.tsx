import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/lib/api';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { formatDistanceToNow } from 'date-fns';

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  data: { orderId?: string; roomId?: string; screen?: string; [key: string]: unknown };
  read_at: string | null;
  created_at: string;
}

interface NotificationsResponse {
  items: NotificationItem[];
  total: number;
  unreadCount: number;
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const role = user?.role === 'business' ? 'business' : 'customer';

  const fetchNotifications = useCallback(async (isRefresh = false) => {
    if (!isAuthenticated || !user) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await apiClient.get<NotificationsResponse>(
        `/notifications?role=${role}&limit=50&offset=0`
      );
      if (res.success && res.data) {
        setItems(res.data.items ?? []);
        setTotal(res.data.total ?? 0);
        setUnreadCount(res.data.unreadCount ?? 0);
      }
    } catch (e) {
      console.error('Fetch notifications failed:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthenticated, user, role]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkRead = async (id: string) => {
    const res = await apiClient.patch(`/notifications/${id}/read`);
    if (res.success) {
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      const res = await apiClient.post(`/notifications/read-all?role=${role}`);
      if (res.success) {
        setItems((prev) => prev.map((n) => ({ ...n, read_at: new Date().toISOString() })));
        setUnreadCount(0);
      }
    } finally {
      setMarkingAll(false);
    }
  };

  const onPressItem = (item: NotificationItem) => {
    if (!item.read_at) handleMarkRead(item.id);
    const data = item.data || {};
    if (data.orderId) {
      router.push(`/order/${data.orderId}` as any);
      return;
    }
    if (data.roomId) {
      router.push({ pathname: '/messages', params: { roomId: data.roomId } } as any);
      return;
    }
    if (data.screen === 'cart') {
      router.push('/tabs/cart');
      return;
    }
    if (data.screen === 'messages') {
      router.push('/messages');
      return;
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Sign in to view notifications.</Text>
      </View>
    );
  }

  if (loading && items.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {unreadCount > 0 && (
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={handleMarkAllRead}
            disabled={markingAll}
            style={styles.markAllButton}
          >
            {markingAll ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Text style={styles.markAllText}>Mark all as read</Text>
            )}
          </TouchableOpacity>
        </View>
      )}
      <FlatList
        data={items}
        keyExtractor={(n) => n.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => fetchNotifications(true)} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="notifications-off-outline" size={48} color={Colors.mutedForeground} />
            <Text style={styles.emptyText}>No notifications yet</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.item, !item.read_at && styles.itemUnread]}
            onPress={() => onPressItem(item)}
            activeOpacity={0.7}
          >
            <View style={styles.itemContent}>
              <Text style={styles.itemTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.itemBody} numberOfLines={2}>
                {item.body}
              </Text>
              <Text style={styles.itemTime}>
                {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  muted: { fontSize: Typography.sizes.base, color: Colors.mutedForeground },
  headerActions: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.card,
  },
  markAllButton: { alignSelf: 'flex-end' },
  markAllText: { fontSize: Typography.sizes.sm, color: Colors.primary, fontWeight: Typography.weights.medium },
  empty: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
  emptyText: { marginTop: Spacing.md, fontSize: Typography.sizes.base, color: Colors.mutedForeground },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.card,
  },
  itemUnread: { backgroundColor: Colors.secondary },
  itemContent: { flex: 1, marginRight: Spacing.sm },
  itemTitle: { fontSize: Typography.sizes.base, fontWeight: Typography.weights.semibold, color: Colors.foreground },
  itemBody: { fontSize: Typography.sizes.sm, color: Colors.mutedForeground, marginTop: 2 },
  itemTime: { fontSize: Typography.sizes.xs, color: Colors.mutedForeground, marginTop: 4 },
});
