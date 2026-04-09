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
import { apiClient } from '@/lib/api';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

export default function ProductsStep() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [hasProducts, setHasProducts] = useState(false);

  useEffect(() => {
    checkProductStatus();
  }, []);

  const checkProductStatus = async () => {
    try {
      const response = await apiClient.get('/business/onboarding-status');
      if (response.success && response.data) {
        setHasProducts(response.data.hasProducts);
      }
    } catch (err: any) {
      console.error('Failed to check product status:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoToProducts = () => {
    router.push('/business-tabs/products');
  };

  const handleNext = () => {
    router.push('/business-onboarding/payouts');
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
            <View style={[styles.progressFill, { width: '75%' }]} />
          </View>
          <Text style={styles.progressText}>Step 3 of 4</Text>
        </View>
        
        <Text style={styles.title}>Add Your First Product</Text>
        <Text style={styles.subtitle}>
          List products so customers can discover and buy from you
        </Text>
      </View>

      <View style={styles.content}>
        <View style={styles.card}>
          <View style={styles.iconContainer}>
            <Ionicons name="cube" size={48} color={Colors.mutedForeground} />
          </View>
          
          <Text style={styles.cardTitle}>Ready to add products?</Text>
          <Text style={styles.cardDescription}>
            Head to the Products page to add your first listing. The more products you add, the more customers can discover your business.
          </Text>

          <TouchableOpacity style={styles.outlineButton} onPress={handleGoToProducts}>
            <Ionicons name="cube" size={20} color={Colors.foreground} />
            <Text style={styles.outlineButtonText}>Go to Products</Text>
          </TouchableOpacity>

          <Text style={styles.helperText}>
            Or skip for now and add products later
          </Text>
        </View>

        {hasProducts && (
          <View style={styles.successBox}>
            <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />
            <Text style={styles.successText}>
              Great! You've added products. You can add more anytime from the Products page.
            </Text>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.button} onPress={handleNext}>
          <Text style={styles.buttonText}>Next</Text>
          <Ionicons name="arrow-forward" size={20} color={Colors.primaryForeground} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.skipButton} onPress={handleNext}>
          <Text style={styles.skipButtonText}>Skip for now</Text>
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
    gap: Spacing.md,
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
  buttonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  skipButton: {
    padding: Spacing.md,
    alignItems: 'center',
  },
  skipButtonText: {
    color: Colors.mutedForeground,
    fontSize: Typography.sizes.base,
  },
});
