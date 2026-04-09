import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { registerForPushNotificationsAsync } from '@/lib/notifications';

/**
 * Registers push token when user is logged in and handles notification tap (deep link).
 * Mount inside AuthProvider and below the router (e.g. in root _layout).
 */
export default function NotificationSetup() {
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const responseListenerRef = useRef<{ remove: () => void } | null>(null);

  // Register for push when user is logged in
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    registerForPushNotificationsAsync().catch((e) =>
      console.warn('[Notifications] Push registration failed:', e)
    );
  }, [isAuthenticated, user?.id]);

  // Handle notification tap -> navigate (guarded so native module failure doesn't crash app)
  useEffect(() => {
    let Notifications: typeof import('expo-notifications') | null = null;
    try {
      Notifications = require('expo-notifications');
    } catch {
      return;
    }
    if (!Notifications?.addNotificationResponseReceivedListener) return;
    responseListenerRef.current = Notifications.addNotificationResponseReceivedListener((response: import('expo-notifications').NotificationResponse) => {
      const data = response.notification.request.content.data as Record<string, unknown>;
      if (!data) return;
      if (data.orderId && typeof data.orderId === 'string') {
        router.push(`/order/${data.orderId}` as any);
        return;
      }
      if (data.roomId && typeof data.roomId === 'string') {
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
      if (data.screen === 'dashboard' || data.screen === 'business') {
        router.push('/business-tabs/dashboard');
        return;
      }
      (router as any).push('/notifications');
    });
    return () => {
      if (responseListenerRef.current?.remove) {
        responseListenerRef.current.remove();
        responseListenerRef.current = null;
      }
    };
  }, [router]);

  return null;
}
