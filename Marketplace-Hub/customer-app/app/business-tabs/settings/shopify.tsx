import { useEffect, useState, useCallback } from 'react';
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
import { useRouter, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

interface ShopifyStatus {
  connected: boolean;
  syncEnabled: boolean;
  connectedAt: string | null;
  shop: string | null;
}

export default function BusinessShopifySettingsScreen() {
  const router = useRouter();
  const { isBusiness } = useAuth();
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<ShopifyStatus | null>(null);
  const [testing, setTesting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [shopInput, setShopInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const response = await apiClient.get<ShopifyStatus>('/business/shopify/status');
      if (response.success && response.data) {
        setStatus(response.data);
        setError(null);
      } else {
        setError(response.message || 'Failed to load Shopify status');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login');
      return;
    }
    loadStatus();
  }, [isBusiness]);

  useFocusEffect(
    useCallback(() => {
      if (!loading) loadStatus();
    }, [loadStatus, loading])
  );

  const handleTestConnection = async () => {
    if (!status?.connected) {
      Alert.alert('Not Connected', 'Connect your Shopify store first.');
      return;
    }
    setTesting(true);
    setError(null);
    try {
      const response = await apiClient.post<{ valid: boolean; message?: string }>('/business/shopify/test', {});
      if (response.success && response.data?.valid) {
        Alert.alert('Connection OK', 'Your Shopify store is connected and working.');
      } else {
        Alert.alert('Connection failed', response.data?.message || 'Could not verify connection');
      }
    } catch (err: unknown) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Connection test failed');
    } finally {
      setTesting(false);
    }
  };

  const handleConnect = async () => {
    const raw = shopInput.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!raw) {
      setError('Enter your Shopify store domain (e.g. mystore.myshopify.com)');
      return;
    }
    const shop = raw.endsWith('.myshopify.com') ? raw : `${raw}.myshopify.com`;
    setConnecting(true);
    setError(null);
    try {
      const response = await apiClient.get<{ url: string }>(`/business/shopify/connect-url?shop=${encodeURIComponent(shop)}`);
      if (!response.success || !response.data?.url) {
        throw new Error(response.message || 'Failed to get connect URL');
      }
      await WebBrowser.openBrowserAsync(response.data.url, {
        toolbarColor: Colors.primary,
        controlsColor: Colors.primaryForeground,
      });
      Alert.alert(
        'Return to app',
        'After authorizing in the browser, return here to see your connection status.',
        [{ text: 'OK' }]
      );
      await loadStatus();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to start connection';
      setError(msg);
      Alert.alert('Error', msg);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    Alert.alert(
      'Disconnect Shopify',
      'Disconnect your Shopify store? Product sync from Shopify will be disabled until you reconnect.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: async () => {
            setDisconnecting(true);
            setError(null);
            try {
              const response = await apiClient.delete('/business/shopify/disconnect');
              if (response.success) {
                Alert.alert('Disconnected', 'Shopify store has been disconnected.');
                await loadStatus();
              } else {
                Alert.alert('Error', response.message || 'Failed to disconnect');
              }
            } catch (err: unknown) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Failed to disconnect');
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
        <Text style={styles.title}>Shopify integration</Text>
        <Text style={styles.subtitle}>
          Connect your Shopify store to sync products with Localito
        </Text>
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Connection status – matches web Card "Connection status" */}
      <View style={styles.section}>
        <Text style={styles.cardTitle}>Connection status</Text>
        <Text style={styles.cardDescription}>Current Shopify store connection</Text>
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <Ionicons
              name={status?.connected ? 'checkmark-circle' : 'close-circle'}
              size={24}
              color={status?.connected ? Colors.success : Colors.destructive}
            />
            <Text style={styles.statusTitle}>
              {status?.connected ? 'Connected' : 'Not connected'}
            </Text>
          </View>
          {status?.connected ? (
            <>
              {status.shop && (
                <Text style={styles.statusText}>Store: {status.shop}</Text>
              )}
              {status.connectedAt && (
                <Text style={styles.statusText}>
                  Connected: {new Date(status.connectedAt).toLocaleDateString()}
                </Text>
              )}
              <Text style={styles.statusText}>Sync enabled: {status.syncEnabled ? 'Yes' : 'No'}</Text>
            </>
          ) : (
            <Text style={styles.statusText}>Connect your Shopify store to sync products</Text>
          )}
        </View>
      </View>

      {status?.connected && (
        <View style={styles.section}>
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.testButton, testing && styles.testButtonDisabled]}
              onPress={handleTestConnection}
              disabled={testing}
            >
              {testing ? (
                <>
                  <ActivityIndicator size="small" color={Colors.primaryForeground} />
                  <Text style={styles.testButtonText}>Testing...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="flask" size={20} color={Colors.primaryForeground} />
                  <Text style={styles.testButtonText}>Test connection</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.disconnectButton, disconnecting && styles.disconnectButtonDisabled]}
              onPress={handleDisconnect}
              disabled={disconnecting}
            >
              {disconnecting ? (
                <>
                  <ActivityIndicator size="small" color={Colors.destructive} />
                  <Text style={styles.disconnectButtonText}>Disconnecting...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="unlink" size={20} color={Colors.destructive} />
                  <Text style={styles.disconnectButtonText}>Disconnect</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {!status?.connected && (
        <View style={styles.section}>
          <Text style={styles.cardTitle}>Connect Shopify store</Text>
          <Text style={styles.cardDescription}>
            Enter your Shopify store domain. You’ll be sent to Shopify to authorize Localito.
          </Text>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Store domain</Text>
            <TextInput
              style={styles.input}
              placeholder="mystore.myshopify.com"
              placeholderTextColor={Colors.mutedForeground}
              value={shopInput}
              onChangeText={setShopInput}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.hint}>Your store’s myshopify.com domain (e.g. mystore.myshopify.com)</Text>
          </View>
          <TouchableOpacity
            style={[styles.connectButton, connecting && styles.connectButtonDisabled]}
            onPress={handleConnect}
            disabled={connecting || !shopInput.trim()}
          >
            {connecting ? (
              <ActivityIndicator color={Colors.primaryForeground} />
            ) : (
              <>
                <Ionicons name="link" size={20} color={Colors.primaryForeground} />
                <Text style={styles.connectButtonText}>Connect with Shopify</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>How it works</Text>
          <Text style={styles.infoLabel}>OAuth:</Text>
          <Text style={styles.infoText}>
            You’ll be redirected to Shopify to approve access. No need to copy API keys.
          </Text>
          <Text style={styles.infoLabel}>Product sync:</Text>
          <Text style={styles.infoText}>
            After connecting, you can link Localito products to Shopify products (and optionally sync stock) from the product edit screen.
          </Text>
          <Text style={styles.infoLabel}>Same as Square:</Text>
          <Text style={styles.infoText}>
            Like Square, you can choose which products sync from Shopify and which use manual stock.
          </Text>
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
  cardTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  cardDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.md,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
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
  hint: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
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
  infoCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  infoTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
  },
  infoLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  infoText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.sm,
  },
});
