import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

interface SquareStatus {
  connected: boolean;
  syncEnabled: boolean;
  connectedAt: string | null;
  locationId: string | null;
}

export default function BusinessSquareSettingsScreen() {
  const router = useRouter();
  const { isBusiness } = useAuth();
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<SquareStatus | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login');
      return;
    }
    loadSquareStatus();
  }, [isBusiness]);

  const loadSquareStatus = async () => {
    try {
      const response = await apiClient.get<SquareStatus>('/business/square/status');
      if (response.success && response.data) {
        setStatus(response.data);
      } else {
        setError(response.message || 'Failed to load Square status');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Start Square OAuth from mobile – opens external browser with Square auth page.
  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    try {
      // Ask backend for the correct Square OAuth URL (same flow as web)
      const response = await apiClient.get<{ url: string }>('/business/square/oauth/url');
      if (!response.success || !response.data?.url) {
        throw new Error(response.message || 'Failed to start Square OAuth');
      }

      const authUrl = response.data.url;
      const supported = await Linking.canOpenURL(authUrl);
      if (!supported) {
        throw new Error('Cannot open Square authorization URL on this device');
      }

      // Open Square in browser; when the seller finishes and is redirected back to Localito,
      // they can return to the app and this screen will show "Connected" after a refresh.
      await Linking.openURL(authUrl);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to start Square connection');
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    Alert.alert(
      'Disconnect Square',
      'Are you sure you want to disconnect your Square account?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: async () => {
            setDisconnecting(true);
            try {
              const response = await apiClient.delete('/business/square/disconnect');
              if (response.success) {
                Alert.alert('Success', 'Square account disconnected');
                await loadSquareStatus();
              } else {
                Alert.alert('Error', response.message || 'Failed to disconnect');
              }
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to disconnect');
            } finally {
              setDisconnecting(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Square Integration</Text>
        <Text style={styles.subtitle}>Connect your Square POS account to enable real-time stock synchronization</Text>
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Connection Status */}
      <View style={styles.section}>
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <Ionicons
              name={status?.connected ? 'checkmark-circle' : 'close-circle'}
              size={24}
              color={status?.connected ? Colors.success : Colors.destructive}
            />
            <Text style={styles.statusTitle}>
              {status?.connected ? 'Connected' : 'Not Connected'}
            </Text>
          </View>
          {status?.connected && (
            <>
              <Text style={styles.statusText}>
                Connected at: {status.connectedAt ? new Date(status.connectedAt).toLocaleDateString() : 'N/A'}
              </Text>
              <Text style={styles.statusText}>
                Location ID: {status.locationId || 'N/A'}
              </Text>
              <Text style={styles.statusText}>
                Sync Enabled: {status.syncEnabled ? 'Yes' : 'No'}
              </Text>
            </>
          )}
        </View>
      </View>

      {status?.connected ? (
        <>
          {/* Disconnect */}
          <View style={styles.section}>
            <TouchableOpacity
              style={[styles.disconnectButton, disconnecting && styles.disconnectButtonDisabled]}
              onPress={handleDisconnect}
              disabled={disconnecting}
            >
              {disconnecting ? (
                <ActivityIndicator color={Colors.destructive} />
              ) : (
                <>
                  <Ionicons name="unlink" size={20} color={Colors.destructive} />
                  <Text style={styles.disconnectButtonText}>Disconnect Square</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </>
      ) : (
        /* Connect via OAuth */
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Connect Square Account</Text>
          <Text style={styles.sectionDescription}>
            Connect your Square account using Square&apos;s secure sign-in. You&apos;ll be redirected to
            Square to grant permissions, then back to Localito.
          </Text>

          <TouchableOpacity
            style={[styles.connectButton, connecting && styles.connectButtonDisabled]}
            onPress={handleConnect}
            disabled={connecting}
          >
            {connecting ? (
              <ActivityIndicator color={Colors.primaryForeground} />
            ) : (
              <>
                <Ionicons name="link" size={20} color={Colors.primaryForeground} />
                  <Text style={styles.connectButtonText}>Connect with Square</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  header: {
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  errorContainer: {
    margin: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.destructive + '20',
    borderRadius: BorderRadius.md,
  },
  errorText: {
    color: Colors.destructive,
    fontSize: Typography.sizes.sm,
  },
  section: {
    padding: Spacing.md,
  },
  statusCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  statusTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  statusText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xs,
  },
  sectionTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
  },
  sectionDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.md,
  },
  formGroup: {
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
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  connectButtonDisabled: {
    opacity: 0.6,
  },
  connectButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  testButtonDisabled: {
    opacity: 0.6,
  },
  testButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  disconnectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.destructive,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  disconnectButtonDisabled: {
    opacity: 0.6,
  },
  disconnectButtonText: {
    color: Colors.destructive,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
});

