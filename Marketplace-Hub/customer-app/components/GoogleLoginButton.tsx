import { useState } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  View,
  Platform,
} from 'react-native';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/lib/api';
import type { User } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

interface GoogleLoginButtonProps {
  role?: 'customer' | 'business';
  isLogin?: boolean;
  onSuccess?: (user: User) => void;
  onError?: (error: string) => void;
  buttonText?: string;
  style?: any;
  disabled?: boolean;
  redirect?: string;
}


  GoogleSignin.configure({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  });

export default function GoogleLoginButton({
  role = 'customer',
  isLogin = true,
  onSuccess,
  onError,
  buttonText,
  style,
  disabled = false,
  redirect,
}: GoogleLoginButtonProps) {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [loading, setLoading] = useState(false);

  /**
   * Handle Button Press
   */
  const handlePress = async () => {
    try {
      setLoading(true);
      if (Platform.OS === 'android') {
        await GoogleSignin.hasPlayServices();
      }
      const userInfo = await GoogleSignin.signIn();
      const idToken = userInfo.data?.idToken;

      if (!idToken) {
        throw new Error('No Google ID token returned from sign in.');
      }

      const apiResponse = await apiClient.post<User>('/auth/google/mobile', {
        idToken,
        role,
        isLogin,
      });

      if (!apiResponse.success || !apiResponse.data) {
        throw new Error(apiResponse.message || 'Authentication failed');
      }

      const user = apiResponse.data;
      await refreshAuth();

      if (user.role === 'business') {
        router.replace('/business-tabs/dashboard');
      } else {
        router.replace((redirect as any) || '/tabs');
      }

      onSuccess?.(user);
    } catch (error: any) {
      if (error?.code === statusCodes.SIGN_IN_CANCELLED) {
        return;
      }
      const message = error?.message || 'Google authentication failed';
      if (onError) {
        onError(message);
      } else {
        Alert.alert('Google Login Failed', message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity
        style={[
          styles.button,
          style,
          (loading || disabled) && styles.disabled,
        ]}
        onPress={handlePress}
        disabled={loading || disabled}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={Colors.foreground}
          />
        ) : (
          <>
            <Image
              source={require('../assets/google.png')}
              style={styles.icon}
              resizeMode="contain"
            />
            <Text style={styles.text}>
              {buttonText ||
                (isLogin
                  ? 'Continue with Google'
                  : 'Sign up with Google')}
            </Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },

  disabled: {
    opacity: 0.6,
  },

  text: {
    color: Colors.foreground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },

  icon: {
    width: 20,
    height: 20,
  },
});