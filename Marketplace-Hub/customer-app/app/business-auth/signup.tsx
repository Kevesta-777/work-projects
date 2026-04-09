import { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, ScrollView, Image, Platform } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import GoogleLoginButton from '@/components/GoogleLoginButton';
import AppleLoginButton from '@/components/AppleLoginButton';
import type { User } from '@/contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function BusinessSignupScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type?: 'product' | 'service' }>();
  const { signup } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    businessName: '',
    businessAddress: '',
    postcode: '',
    city: '',
    phone: '',
    businessType: (type || '') as 'product' | 'service' | '',
  });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);

  // Pre-select business type from URL param
  useEffect(() => {
    if (type && (type === 'product' || type === 'service')) {
      setFormData(prev => ({ ...prev, businessType: type }));
    }
  }, [type]);

  const handleSignup = async () => {
    if (!formData.username.trim() || !formData.email.trim() || !formData.password.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    if (formData.password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    if (!formData.businessName.trim()) {
      Alert.alert('Error', 'Business name is required');
      return;
    }

    if (!formData.postcode.trim() && !formData.city.trim()) {
      Alert.alert('Error', 'Please provide either postcode or city');
      return;
    }

    if (!formData.businessType) {
      Alert.alert('Error', 'Please select your business type (Products/Retail or Services)');
      return;
    }

    if (!acceptedTerms) {
      Alert.alert(
        'Terms Required',
        'Please agree to the Terms & Conditions and our zero-tolerance policy for objectionable content before creating a business account.',
      );
      return;
    }

    setLoading(true);
    try {
      const businessData = {
        businessName: formData.businessName.trim(),
        businessAddress: formData.businessAddress.trim() || undefined,
        postcode: formData.postcode.trim() || undefined,
        city: formData.city.trim() || undefined,
        phone: formData.phone.trim() || undefined,
        businessType: formData.businessType,
      };

      const user = await signup(
        formData.username,
        formData.email,
        formData.password,
        'business',
        businessData
      );
      // New business signups go to onboarding
      router.replace('/business-onboarding');
    } catch (error: any) {
      Alert.alert('Signup Failed', error.message || 'Failed to create account');
    } finally {
      setLoading(false);
    }
  };
  const handleGoogleSuccess = (user: User) => {
    if (user.role !== 'business') {
      Alert.alert('Access Denied', 'This account is not a business account. Please use the customer login.');
      return;
    }
    router.replace('/business-onboarding');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.content}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/images/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.title}>Business Signup</Text>
        <Text style={styles.subtitle}>Create your business account</Text>

        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Username *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter username"
              placeholderTextColor={Colors.mutedForeground}
              value={formData.username}
              onChangeText={(text) => setFormData({ ...formData, username: text })}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter email"
              placeholderTextColor={Colors.mutedForeground}
              value={formData.email}
              onChangeText={(text) => setFormData({ ...formData, email: text })}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Password *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter password"
              placeholderTextColor={Colors.mutedForeground}
              value={formData.password}
              onChangeText={(text) => setFormData({ ...formData, password: text })}
              secureTextEntry
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Confirm Password *</Text>
            <TextInput
              style={styles.input}
              placeholder="Confirm password"
              placeholderTextColor={Colors.mutedForeground}
              value={formData.confirmPassword}
              onChangeText={(text) => setFormData({ ...formData, confirmPassword: text })}
              secureTextEntry
              autoCapitalize="none"
            />
          </View>

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>Business Information</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>What type of business do you operate? *</Text>
            <View style={styles.radioContainer}>
              <TouchableOpacity
                style={[styles.radioButton, formData.businessType === 'product' && styles.radioButtonSelected]}
                onPress={() => setFormData({ ...formData, businessType: 'product' })}
              >
                <View style={styles.radioCircle}>
                  {formData.businessType === 'product' && <View style={styles.radioCircleInner} />}
                </View>
                <View style={styles.radioLabel}>
                  <Text style={styles.radioTitle}>Products/Retail</Text>
                  <Text style={styles.radioSubtitle}>Physical goods, food & drink, etc.</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.radioButton, formData.businessType === 'service' && styles.radioButtonSelected]}
                onPress={() => setFormData({ ...formData, businessType: 'service' })}
              >
                <View style={styles.radioCircle}>
                  {formData.businessType === 'service' && <View style={styles.radioCircleInner} />}
                </View>
                <View style={styles.radioLabel}>
                  <Text style={styles.radioTitle}>Services</Text>
                  <Text style={styles.radioSubtitle}>Cleaning, hair, massage, repairs, etc.</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Business Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter business name"
              placeholderTextColor={Colors.mutedForeground}
              value={formData.businessName}
              onChangeText={(text) => setFormData({ ...formData, businessName: text })}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Business Address</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter business address"
              placeholderTextColor={Colors.mutedForeground}
              value={formData.businessAddress}
              onChangeText={(text) => setFormData({ ...formData, businessAddress: text })}
            />
          </View>

          <View style={styles.inputRow}>
            <View style={[styles.inputContainer, { flex: 1, marginRight: Spacing.sm }]}>
              <Text style={styles.label}>Postcode</Text>
              <TextInput
                style={styles.input}
                placeholder="Postcode"
                placeholderTextColor={Colors.mutedForeground}
                value={formData.postcode}
                onChangeText={(text) => setFormData({ ...formData, postcode: text })}
              />
            </View>
            <View style={[styles.inputContainer, { flex: 1, marginLeft: Spacing.sm }]}>
              <Text style={styles.label}>City</Text>
              <TextInput
                style={styles.input}
                placeholder="City"
                placeholderTextColor={Colors.mutedForeground}
                value={formData.city}
                onChangeText={(text) => setFormData({ ...formData, city: text })}
              />
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Phone</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter phone number"
              placeholderTextColor={Colors.mutedForeground}
              value={formData.phone}
              onChangeText={(text) => setFormData({ ...formData, phone: text })}
              keyboardType="phone-pad"
            />
          </View>

          {/* Terms & zero-tolerance consent */}
          <View style={styles.termsContainer}>
            <TouchableOpacity
              style={styles.checkbox}
              onPress={() => setAcceptedTerms((prev) => !prev)}
              activeOpacity={0.7}
            >
              {acceptedTerms && <View style={styles.checkboxInner} />}
            </TouchableOpacity>
            <Text style={styles.termsText}>
              By signing up, you agree to our{' '}
              <Text style={styles.termsLink} onPress={() => router.push('/terms')}>
                Terms & Conditions
              </Text>{' '}
              and understand there is zero tolerance for objectionable content, illegal goods or services,
              and abusive behaviour.
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleSignup}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.primaryForeground} />
            ) : (
              <Text style={styles.buttonText}>Sign Up</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => router.push('/login-select')}
          >
            <Text style={styles.linkText}>
              Already have an account? <Text style={styles.linkTextBold}>Sign In</Text>
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => router.push('/welcome')}
          >
            <Text style={styles.linkText}>
              Not a business? <Text style={styles.linkTextBold}>Go Back</Text>
            </Text>
          </TouchableOpacity>

          {/* Social sign-up options */}
          <>
            {/* Divider */}
            <View style={styles.dividerContainer}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>Or sign up with</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Sign up with Apple (iOS only) */}
            <AppleLoginButton
              role="business"
              isLogin={false}
              disabled={loading}
              style={styles.socialButton}
            />

            {/* Google Sign Up Button */}
            <GoogleLoginButton
              role="business"
              isLogin={false}
              onSuccess={handleGoogleSuccess}
              disabled={loading}
              style={styles.socialButton}
            />
          </>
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
  contentContainer: {
    flexGrow: 1,
    padding: Spacing.md,
  },
  content: {
    width: '100%',
    maxWidth: 400,
    marginVertical: 130,
    alignSelf: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xxl,
  },
  logo: {
    height: 80,
    width: '100%',
    maxWidth: 200,
  },
  logoText: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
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
  form: {
    width: '100%',
  },
  inputContainer: {
    marginBottom: Spacing.md,
  },
  inputRow: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  termsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.lg,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: Spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  checkboxInner: {
    width: 12,
    height: 12,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },
  termsText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    lineHeight: 18,
  },
  termsLink: {
    color: Colors.primary,
    textDecorationLine: 'underline',
  },
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: Typography.sizes.base,
    backgroundColor: Colors.card,
    color: Colors.foreground,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.lg,
  },
  dividerContainer: {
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
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.md,
  },
  radioContainer: {
    gap: Spacing.sm,
  },
  radioButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.card,
  },
  radioButtonSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '0D', // 5% opacity
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.mutedForeground,
    marginRight: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  radioLabel: {
    flex: 1,
  },
  radioTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
  },
  radioSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: 2,
  },
  button: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  linkButton: {
    marginTop: Spacing.md,
    alignItems: 'center',
  },
  linkText: {
    color: Colors.mutedForeground,
    fontSize: Typography.sizes.sm,
  },
  linkTextBold: {
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  googleButtonDisabled: {
    opacity: 0.6,
  },
  googleButtonText: {
    color: Colors.foreground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
  },
});

