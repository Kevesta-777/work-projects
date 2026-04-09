/**
 * Push and in-app notifications.
 * - In-app: stored in DB and shown in /notifications (role = customer | business).
 * - Push: Expo Push; token is registered with backend after login (customer and business use same auth).
 *
 * Android APK: For push to work on a real device you need:
 * 1. app.config.js extra.eas.projectId (or EXPO_PUBLIC_PROJECT_ID) so getExpoPushTokenAsync gets a valid token.
 * 2. FCM credentials configured in EAS (e.g. run `eas credentials` and set up Android FCM, or upload
 *    google-services.json). See https://docs.expo.dev/push-notifications/push-notifications-setup/
 */
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { apiClient } from '@/lib/api';

/** EAS project ID required for valid push tokens in standalone/APK builds. Falls back to env. */
function getProjectId(): string | undefined {
  return (Constants.expoConfig as any)?.extra?.eas?.projectId ?? process.env.EXPO_PUBLIC_PROJECT_ID;
}

// Show notifications when app is in foreground; use HIGH priority so they pop up on Android.
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
      priority: Notifications.AndroidNotificationPriority.HIGH,
    }),
  });
} catch (e) {
  // Native module may not be ready or available (e.g. in some builds); notifications will use system default
}

export type NotificationData = {
  orderId?: string;
  roomId?: string;
  productId?: string;
  screen?: string;
  [key: string]: unknown;
};

/** Create Android default notification channel so push shows as heads-up (required on Android 8+). */
async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      enableVibrate: true,
    });
  } catch (e) {
    console.warn('[Notifications] Failed to create Android channel:', e);
  }
}

/**
 * Request permission and return Expo push token, or null if not granted / not physical device.
 */
export async function getExpoPushTokenAsync(): Promise<string | null> {
  if (!Device.isDevice) return null;
  await ensureAndroidChannel();
  const { status: existing } = await Notifications.getPermissionsAsync();
  let final = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    final = status;
  }
  if (final !== 'granted') return null;
  const projectId = getProjectId();
  if (!projectId) {
    console.warn('[Notifications] No EAS projectId (extra.eas.projectId or EXPO_PUBLIC_PROJECT_ID). Push token may be invalid in standalone builds.');
  }
  const tokenData = await Notifications.getExpoPushTokenAsync({
    projectId: projectId || undefined,
  });
  return tokenData?.data ?? null;
}

/**
 * Register the current device's push token with the backend (call after login).
 */
export async function registerPushTokenWithBackend(token: string): Promise<boolean> {
  const platform = Platform.OS === 'ios' ? 'ios' : 'android';
  const res = await apiClient.post<unknown>('/notifications/push-token', { token, platform });
  return res.success;
}

/**
 * One-shot: request permission, get token, register with backend. Call when user is logged in.
 */
export async function registerForPushNotificationsAsync(): Promise<void> {
  const token = await getExpoPushTokenAsync();
  if (token) await registerPushTokenWithBackend(token);
}
