import { useState } from 'react';
import {
  Platform,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/lib/api';
import type { User } from '@/contexts/AuthContext';
import { Colors, BorderRadius } from '@/constants/colors';

const isIOS = Platform.OS === 'ios';

interface AppleLoginButtonProps {
  role?: 'customer' | 'business';
  isLogin?: boolean; // true for login, false for signup
  onSuccess?: (user: User) => void;
  onError?: (error: string) => void;
  disabled?: boolean;
  redirect?: string; // Optional redirect path after successful login
  style?: any; // Allow parent screens to align spacing with other social buttons
}

export default function AppleLoginButton({
  role = 'customer',
  isLogin = true,
  onSuccess,
  onError,
  disabled = false,
  redirect,
  style,
}: AppleLoginButtonProps) {
  const router = useRouter();
  const { setUser } = useAuth();
  const [loading, setLoading] = useState(false);

  // Apple Sign in is only available on iOS.
  if (!isIOS) {
    return null;
  }

  const handlePress = async () => {
    if (disabled || loading) return;

    try {
      setLoading(true);

      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (!credential.identityToken) {
        throw new Error('Missing identity token from Apple.');
      }

      const fullName =
        credential.fullName &&
        [
          credential.fullName.givenName,
          credential.fullName.familyName,
        ]
          .filter(Boolean)
          .join(' ');

      const apiResponse = await apiClient.post<User>('/auth/apple/mobile', {
        identityToken: credential.identityToken,
        email: credential.email,
        fullName,
        role,
        isLogin,
      });

      if (!apiResponse.success || !apiResponse.data) {
        throw new Error(apiResponse.message || 'Authentication failed');
      }

      const user = apiResponse.data;
      setUser(user);

      // Navigation based on role (mirror GoogleLoginButton behaviour)
      if (user.role === 'business') {
        if (!isLogin) {
          // New sign-ups go to onboarding
          router.replace('/business-onboarding');
        } else {
          // Existing business users go to dashboard
          router.replace('/business-tabs/dashboard');
        }
      } else {
        // Customers: respect redirect if provided
        if (redirect) {
          router.replace(redirect as any);
        } else {
          router.replace('/tabs');
        }
      }

      if (onSuccess) {
        onSuccess(user);
      }
    } catch (error: any) {
      const message: string | undefined = error?.message;

      // Treat standard cancellation + generic unknown-authorization errors as "soft" cancels:
      // users often see this when dismissing the sheet or when iOS returns a transient error.
      if (
        error?.code === 'ERR_CANCELED' ||
        message === 'The authorization attempt failed for an unknown reason.'
      ) {
        console.warn('Apple Auth cancelled or unknown transient error:', {
          code: error?.code,
          message,
        });
        setLoading(false);
        return;
      }

      console.error('Apple Auth Error:', error);
      const fallbackMessage = message || 'Failed to sign in with Apple';
      // Do not show a native alert for Apple sign-in failures; surface via callback only.
      if (onError) {
        onError(fallbackMessage);
      }
      setLoading(false);
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.buttonBase,
        style,
        (disabled || loading) && styles.buttonDisabled,
      ]}
      onPress={handlePress}
      disabled={disabled || loading}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator color={Colors.foreground} />
      ) : (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={BorderRadius.md}
          style={styles.appleButton}
          onPress={handlePress}
        />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  buttonBase: {
    width: '100%',
    height: 48,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  appleButton: {
    width: '100%',
    height: '100%',
  },
});

