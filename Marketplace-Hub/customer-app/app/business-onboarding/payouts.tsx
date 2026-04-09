import { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from '@/lib/api';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

export default function PayoutsStep() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [stripeSetup, setStripeSetup] = useState(false);

  useEffect(() => {
    checkStripeStatus();
  }, []);

  const checkStripeStatus = async () => {
    try {
      const response = await apiClient.get('/business/onboarding-status');
      if (response.success && response.data) {
        setStripeSetup(response.data.stripeSetup);
      }
    } catch (err: any) {
      console.error('Failed to check Stripe status:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoToPayouts = () => {
    router.push('/business-tabs/payouts');
  };

  const handleFinish = async () => {
    setCompleting(true);
    try {
      await apiClient.post('/business/onboarding-complete', {});
      
      // Clear tour flag if present
      await AsyncStorage.removeItem('localito_show_business_tour');
      
      router.replace('/business-tabs/dashboard');
    } catch (err: any) {
      console.error('Error marking onboarding complete:', err);
      // Navigate anyway
      router.replace('/business-tabs/dashboard');
    } finally {
      setCompleting(false);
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
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.header}>
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: '100%' }]} />
          </View>
          <Text style={styles.progressText}>Step 4 of 4</Text>
        </View>
        
        <Text style={styles.title}>Set Up Payouts</Text>
        <Text style={styles.subtitle}>
          Connect Stripe to receive instant payouts when customers pick up orders
        </Text>
      </View>

      <View style={styles.content}>
        <View style={styles.card}>
          <View style={styles.iconContainer}>
            <Ionicons name="wallet" size={48} color={Colors.mutedForeground} />
          </View>
          
          <Text style={styles.cardTitle}>Connect Stripe for Payouts</Text>
          <Text style={styles.cardDescription}>
            Set up Stripe to receive instant payouts when customers pick up their orders. This is required to accept payments.
          </Text>

          <TouchableOpacity style={styles.outlineButton} onPress={handleGoToPayouts}>
            <Ionicons name="wallet" size={20} color={Colors.foreground} />
            <Text style={styles.outlineButtonText}>Set Up Stripe</Text>
          </TouchableOpacity>

          <Text style={styles.helperText}>
            Or skip for now and set up payments later
          </Text>
        </View>

        {stripeSetup && (
          <View style={styles.successBox}>
            <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />
            <Text style={styles.successText}>
              Perfect! Your Stripe account is set up and ready to receive payments.
            </Text>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.button, completing && styles.buttonDisabled]}
          onPress={handleFinish}
          disabled={completing}
        >
          {completing ? (
            <ActivityIndicator color={Colors.primaryForeground} />
          ) : (
            <>
              <Text style={styles.buttonText}>Go to Dashboard</Text>
              <Ionicons name="checkmark-circle" size={20} color={Colors.primaryForeground} />
            </>
          )}
        </TouchableOpacity>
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
    padding: Spacing.lg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  header: {
    marginBottom: Spacing.xl,
  },
  progressContainer: {
    marginBottom: Spacing.lg,
  },
  progressBar: {
    height: 8,
    backgroundColor: Colors.border,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  progressText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  title: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
  },
  content: {
    marginBottom: Spacing.xl,
  },
  card: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
  },
  iconContainer: {
    marginBottom: Spacing.md,
  },
  cardTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  cardDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  outlineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  outlineButtonText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
  },
  helperText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: Spacing.md,
    textAlign: 'center',
  },
  successBox: {
    flexDirection: 'row',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#86efac',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  successText: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    color: '#166534',
  },
  footer: {
    marginTop: Spacing.lg,
  },
  button: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
});
