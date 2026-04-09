import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

export default function SquareIntegrationStep() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    accessToken: '',
    locationId: '',
  });

  const handleConnect = async () => {
    if (!formData.accessToken.trim() || !formData.locationId.trim()) {
      Alert.alert('Error', 'Please enter both access token and location ID');
      return;
    }

    setSaving(true);
    try {
      const response = await apiClient.post('/business/square/connect', formData);
      if (response.success) {
        router.push('/business-onboarding/products');
      } else {
        Alert.alert('Error', response.message || 'Failed to connect Square');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to connect Square');
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = () => {
    router.push('/business-onboarding/products');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.header}>
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: '50%' }]} />
          </View>
          <Text style={styles.progressText}>Step 2 of 4</Text>
        </View>
        
        <Text style={styles.title}>Square Integration</Text>
        <Text style={styles.subtitle}>
          Connect your Square POS for automatic stock synchronization
        </Text>
      </View>

      <View style={styles.form}>
        <View style={styles.infoBox}>
          <Ionicons name="information-circle" size={20} color={Colors.primary} />
          <Text style={styles.infoText}>
            This step is optional. You can connect Square now or set it up later in Settings.
          </Text>
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Square Access Token</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your Square API access token"
            placeholderTextColor={Colors.mutedForeground}
            value={formData.accessToken}
            onChangeText={(text) => setFormData({ ...formData, accessToken: text })}
            autoCapitalize="none"
          />
          <Text style={styles.helperText}>
            You can find this in your Square Developer Dashboard
          </Text>
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Square Location ID</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your Square location ID"
            placeholderTextColor={Colors.mutedForeground}
            value={formData.locationId}
            onChangeText={(text) => setFormData({ ...formData, locationId: text })}
            autoCapitalize="none"
          />
          <Text style={styles.helperText}>
            The location ID where your inventory is managed
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.button, saving && styles.buttonDisabled]}
          onPress={handleConnect}
          disabled={saving || !formData.accessToken.trim() || !formData.locationId.trim()}
        >
          {saving ? (
            <ActivityIndicator color={Colors.primaryForeground} />
          ) : (
            <>
              <Text style={styles.buttonText}>Connect Square</Text>
              <Ionicons name="arrow-forward" size={20} color={Colors.primaryForeground} />
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.skipButton}
          onPress={handleSkip}
          disabled={saving}
        >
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
  form: {
    marginBottom: Spacing.xl,
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: Colors.accent,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  infoText: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
  },
  inputContainer: {
    marginBottom: Spacing.md,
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
  helperText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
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
  buttonDisabled: {
    opacity: 0.6,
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
