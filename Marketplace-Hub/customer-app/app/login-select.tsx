import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import GoogleLoginButton from '@/components/GoogleLoginButton';
import AppleLoginButton from '@/components/AppleLoginButton';
import type { User } from '@/contexts/AuthContext';

export default function LoginSelectScreen() {
  const router = useRouter();
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleCustomerLogin = () => {
    router.push('/auth/login');
  };

  const handleBusinessLogin = () => {
    router.push('/business-auth/login');
  };

  const handleSignUp = () => {
    router.push('/welcome');
  };

  const handleGoogleSuccess = (user: User) => {
    // Redirect based on user role
    if (user.role === 'business') {
      router.replace('/business-tabs/dashboard');
    } else if (user.role === 'admin') {
      Alert.alert('Info', 'Admin login not available in mobile app. Please use the web interface.');
    } else {
      router.replace('/tabs');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/images/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        {/* Header */}
        <Text style={styles.title}>Welcome Back</Text>
        <Text style={styles.subtitle}>Sign in to your account</Text>

        {/* Login Buttons */}
        <View style={styles.buttonsContainer}>
          <TouchableOpacity style={styles.loginButton} onPress={handleCustomerLogin}>
            <Ionicons name="person-outline" size={24} color={Colors.primaryForeground} style={styles.buttonIcon} />
            <Text style={styles.loginButtonText}>Sign in as Customer</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.loginButton, styles.businessButton]} onPress={handleBusinessLogin}>
            <Ionicons name="storefront-outline" size={24} color={Colors.primary} style={styles.buttonIcon} />
            <Text style={[styles.loginButtonText, styles.businessButtonText]}>Sign in as Business</Text>
          </TouchableOpacity>
        </View>

        {/* Divider */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>Or continue with</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Sign in with Apple (iOS only) */}
        <AppleLoginButton
          role="customer"
          isLogin={true}
          disabled={googleLoading}
          style={styles.socialButton}
        />

        {/* Google Sign In */}
        <GoogleLoginButton
          role="customer"
          isLogin={true}
          onSuccess={handleGoogleSuccess}
          disabled={googleLoading}
          style={styles.socialButton}
        />

        {/* Sign Up Link */}
        <TouchableOpacity style={styles.signUpLink} onPress={handleSignUp}>
          <Text style={styles.signUpText}>
            Don't have an account? <Text style={styles.signUpTextBold}>Sign Up</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    padding: Spacing.md,
  },
  content: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  logo: {
    height: 80,
    width: '100%',
    maxWidth: 200,
  },
  title: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xl,
    textAlign: 'center',
  },
  buttonsContainer: {
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  businessButton: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  buttonIcon: {
    marginRight: Spacing.sm,
  },
  loginButtonText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.primaryForeground,
  },
  businessButtonText: {
    color: Colors.primary,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dividerText: {
    marginHorizontal: Spacing.md,
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  socialButton: {
    marginTop: Spacing.sm,
  },
  signUpLink: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
  },
  signUpText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
  },
  signUpTextBold: {
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
});
