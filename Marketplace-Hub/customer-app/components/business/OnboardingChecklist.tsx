import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from '@/lib/api';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

interface OnboardingStatus {
  profileComplete: boolean;
  squareConnected: boolean;
  hasProducts: boolean;
  stripeSetup: boolean;
  onboardingCompletedAt: string | null;
  allComplete: boolean;
}

interface ChecklistItemProps {
  icon: string;
  title: string;
  description: string;
  completed: boolean;
  optional?: boolean;
  onPress: () => void;
}

function ChecklistItem({ icon, title, description, completed, optional, onPress }: ChecklistItemProps) {
  return (
    <TouchableOpacity style={styles.item} onPress={onPress}>
      <View style={styles.itemIcon}>
        <Ionicons
          name={completed ? 'checkmark-circle' : 'ellipse-outline'}
          size={20}
          color={completed ? Colors.primary : Colors.mutedForeground}
        />
      </View>
      <View style={styles.itemContent}>
        <View style={styles.itemHeader}>
          <Ionicons name={icon as any} size={16} color={Colors.foreground} />
          <Text style={styles.itemTitle}>
            {title}
            {optional && <Text style={styles.optionalText}> (optional)</Text>}
          </Text>
        </View>
        <Text style={styles.itemDescription}>{description}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
    </TouchableOpacity>
  );
}

export function OnboardingChecklist() {
  const router = useRouter();
  const [status, setStatus] = useState<OnboardingStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    loadOnboardingStatus();
    checkDismissed();
  }, []);

  const checkDismissed = async () => {
    const isDismissed = await AsyncStorage.getItem('localito_checklist_dismissed');
    setDismissed(isDismissed === 'true');
  };

  const loadOnboardingStatus = async () => {
    try {
      const response = await apiClient.get('/business/onboarding-status');
      if (response.success && response.data) {
        setStatus(response.data);
      }
    } catch (err) {
      console.error('Failed to load onboarding status:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDismiss = async () => {
    setDismissed(true);
    await AsyncStorage.setItem('localito_checklist_dismissed', 'true');
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color={Colors.primary} />
      </View>
    );
  }

  // Don't show if dismissed, onboarding complete, or all tasks done
  if (
    dismissed ||
    !status ||
    status.onboardingCompletedAt ||
    (status.profileComplete && status.hasProducts && status.stripeSetup)
  ) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Get Started</Text>
          <Text style={styles.subtitle}>Complete these steps to start accepting orders</Text>
        </View>
        <TouchableOpacity onPress={handleDismiss}>
          <Ionicons name="close" size={24} color={Colors.foreground} />
        </TouchableOpacity>
      </View>

      <View style={styles.list}>
        <ChecklistItem
          icon="storefront"
          title="Complete your profile"
          description="Add business name, address, and contact details"
          completed={status.profileComplete}
          onPress={() => router.push('/business-tabs/settings')}
        />

        <ChecklistItem
          icon="cube"
          title="Add products"
          description="List items for customers to discover and purchase"
          completed={status.hasProducts}
          onPress={() => router.push('/business-tabs/products')}
        />

        <ChecklistItem
          icon="wallet"
          title="Set up payouts"
          description="Connect Stripe to receive payments"
          completed={status.stripeSetup}
          onPress={() => router.push('/business-tabs/payouts')}
        />
      </View>

      {!status.profileComplete && (
        <View style={styles.infoBox}>
          <Ionicons name="information-circle" size={16} color={Colors.primary} />
          <Text style={styles.infoText}>
            Complete your profile first to get approved and start selling.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
  },
  loadingContainer: {
    padding: Spacing.lg,
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  list: {
    padding: Spacing.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.md,
  },
  itemIcon: {
    marginTop: 2,
  },
  itemContent: {
    flex: 1,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  itemTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
  },
  optionalText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  itemDescription: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: Colors.accent,
    padding: Spacing.md,
    margin: Spacing.lg,
    marginTop: 0,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  infoText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.foreground,
  },
});
