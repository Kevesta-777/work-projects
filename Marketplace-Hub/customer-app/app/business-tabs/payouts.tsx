import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

interface Earnings {
  totalRevenue: number;
  totalPayouts: number;
  pendingPayouts: number;
  availableBalance: number;
}

interface Payout {
  id: string;
  amount: number;
  status: string;
  payout_method: string;
  currency?: string;
  transaction_id?: string;
  notes?: string;
  created_at: string;
  processed_at?: string;
  completed_at?: string;
}

interface StripeAccountStatus {
  id: string;
  business_id: string; // Formerly retailer_id
  retailer_id?: string; // Legacy support
  stripe_account_id: string;
  onboarding_completed: boolean;
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted?: boolean;
}

interface PayoutSettings {
  id: string;
  businessId: string; // Formerly retailerId
  retailerId?: string; // Legacy support
  payoutMethod: string;
  isVerified: boolean;
  accountDetails?: { last4?: string; accountNumber?: string; sortCode?: string; email?: string };
}

export default function BusinessPayoutsScreen() {
  const router = useRouter();
  const { isBusiness } = useAuth();
  const [earnings, setEarnings] = useState<Earnings | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [requestForm, setRequestForm] = useState({
    amount: '',
    notes: '',
    currency: 'GBP',
  });
  const [stripeStatus, setStripeStatus] = useState<StripeAccountStatus | null>(null);
  const [loadingStripe, setLoadingStripe] = useState(false);
  const [settings, setSettings] = useState<PayoutSettings | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    payoutMethod: 'bank' as 'bank' | 'paypal' | 'stripe',
    accountDetails: {} as Record<string, any>,
  });

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login');
      return;
    }
    fetchData();
    fetchStripeStatus();
  }, [isBusiness]);

  const fetchData = async () => {
    try {
      await Promise.all([fetchEarnings(), fetchPayouts(), fetchSettings()]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const response = await apiClient.get<PayoutSettings>('/business/payout-settings');
      if (response.success && response.data) {
        setSettings(response.data);
        setSettingsForm({
          payoutMethod: response.data.payoutMethod as 'bank' | 'paypal' | 'stripe',
          accountDetails: response.data.accountDetails || {},
        });
      }
    } catch (err) {
      console.error('Failed to fetch payout settings:', err);
    }
  };

  const handleRequestVerification = async () => {
    try {
      const response = await apiClient.post('/business/payout-settings/request-verification', {});

      if (response.success) {
        Alert.alert('Success', response.message || 'Verification request submitted. An admin will review it shortly.');
        await fetchSettings();
      } else {
        Alert.alert('Error', response.message || 'Failed to request verification');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to request verification');
    }
  };

  const handleSaveSettings = async () => {
    // Validate account details based on payout method
    if (settingsForm.payoutMethod === 'bank') {
      if (!settingsForm.accountDetails.accountNumber || !settingsForm.accountDetails.sortCode) {
        Alert.alert('Validation Error', 'Please fill in both account number and sort code for bank transfer');
        return;
      }
    } else if (settingsForm.payoutMethod === 'paypal') {
      if (!settingsForm.accountDetails.email) {
        Alert.alert('Validation Error', 'Please enter your PayPal email address');
        return;
      }
    }
    // Stripe doesn't need validation - handled via Stripe Connect
    // For Stripe, send empty account details
    const payload = {
      payoutMethod: settingsForm.payoutMethod,
      accountDetails: settingsForm.payoutMethod === 'stripe' ? {} : settingsForm.accountDetails,
    };

    setSavingSettings(true);
    try {
      const response = await apiClient.put('/business/payout-settings', {
        ...payload,
      });

      if (response.success) {
        Alert.alert('Success', 'Payout settings saved successfully');
        setSettingsModalOpen(false);
        await fetchSettings();
      } else {
        Alert.alert('Error', response.message || 'Failed to save settings');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const fetchStripeStatus = async () => {
    try {
      const response = await apiClient.get<StripeAccountStatus>('/business/stripe/status');
      if (response.success && response.data) {
        setStripeStatus(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch Stripe status:', err);
      // Don't set error - Stripe status is optional
    }
  };

  const fetchEarnings = async () => {
    try {
      const response = await apiClient.get<Earnings>('/business/earnings');
      if (response.success && response.data) {
        setEarnings(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch earnings:', err);
    }
  };

  const fetchPayouts = async () => {
    try {
      const response = await apiClient.get<Payout[]>('/business/payouts');
      if (response.success && Array.isArray(response.data)) {
        setPayouts(response.data.map((p: any) => ({
          ...p,
          currency: p.currency || 'GBP',
          amount: typeof p.amount === 'string' ? parseFloat(p.amount) : (typeof p.amount === 'number' ? p.amount : 0),
        })));
      }
    } catch (err) {
      console.error('Failed to fetch payouts:', err);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleRequestPayout = async () => {
    if (!requestForm.amount || parseFloat(requestForm.amount) <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    if (!earnings || parseFloat(requestForm.amount) > earnings.availableBalance) {
      Alert.alert('Error', 'Amount exceeds available balance');
      return;
    }

    setSubmitting(true);
    try {
      const response = await apiClient.post('/business/payouts/request', {
        amount: parseFloat(requestForm.amount),
        currency: requestForm.currency,
        notes: requestForm.notes.trim() || null,
      });

      if (response.success) {
        Alert.alert('Success', 'Payout request submitted successfully');
        setRequestModalOpen(false);
        setRequestForm({ amount: '', notes: '', currency: 'GBP' });
        fetchData();
      } else {
        Alert.alert('Error', response.message || 'Failed to request payout');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to request payout');
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return Colors.success;
      case 'pending':
        return Colors.warning;
      case 'failed':
      case 'cancelled':
        return Colors.destructive;
      default:
        return Colors.mutedForeground;
    }
  };

  const handleConnectStripe = async () => {
    setLoadingStripe(true);
    try {
      const response = await apiClient.get<{ url?: string; message?: string }>('/business/stripe/onboarding-link');
      
      if (response.success && response.data) {
        if (response.data.url) {
          const canOpen = await Linking.canOpenURL(response.data.url);
          if (canOpen) {
            await Linking.openURL(response.data.url);
          } else {
            Alert.alert('Error', 'Cannot open Stripe connection URL');
          }
        } else {
          Alert.alert('Already Connected', response.data.message || 'Your Stripe account is already linked.');
          fetchStripeStatus();
        }
      } else {
        throw new Error(response.message || 'Failed to get Stripe connection link');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to connect Stripe');
    } finally {
      setLoadingStripe(false);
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
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Payouts</Text>
        <Text style={styles.subtitle}>Manage your earnings and payouts</Text>
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Earnings Summary */}
        {earnings && (
          <View style={styles.earningsSection}>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Available Balance</Text>
                <Text style={styles.statValue}>£{earnings.availableBalance.toFixed(2)}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Total Revenue</Text>
                <Text style={styles.statValue}>£{earnings.totalRevenue.toFixed(2)}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Total Payouts</Text>
                <Text style={styles.statValue}>£{earnings.totalPayouts.toFixed(2)}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Pending Payouts</Text>
                <Text style={[styles.statValue, { color: Colors.warning }]}>
                  £{earnings.pendingPayouts.toFixed(2)}
                </Text>
              </View>
            </View>

            <View style={styles.actionsContainer}>
              <TouchableOpacity
                style={[styles.requestButton, styles.settingsButton]}
                onPress={() => setSettingsModalOpen(true)}
              >
                <Ionicons name="settings-outline" size={20} color={Colors.primary} />
                <Text style={styles.settingsButtonText}>
                  {settings ? 'Update Payout Settings' : 'Configure Payout Settings'}
                </Text>
              </TouchableOpacity>
              {earnings.availableBalance > 0 && (
                <TouchableOpacity
                  style={[styles.requestButton, (!settings || !settings.isVerified) && styles.requestButtonDisabled]}
                  onPress={() => setRequestModalOpen(true)}
                  disabled={!settings || !settings.isVerified}
                >
                  <Ionicons name="cash" size={20} color={Colors.primaryForeground} />
                  <Text style={styles.requestButtonText}>Request Payout</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* Stripe Connect Section */}
        <View style={styles.section}>
          <View style={styles.stripeCard}>
            <View style={styles.stripeHeader}>
              <Ionicons name="card" size={24} color={Colors.primary} />
              <View style={styles.stripeHeaderText}>
                <Text style={styles.stripeTitle}>Stripe Connect</Text>
                <Text style={styles.stripeSubtitle}>
                  Connect your Stripe account to receive automatic payouts from orders
                </Text>
              </View>
            </View>

            {stripeStatus ? (
              <View style={styles.stripeContent}>
                {stripeStatus.charges_enabled && stripeStatus.payouts_enabled ? (
                  <View style={[styles.alertContainer, styles.successAlert]}>
                    <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
                    <Text style={styles.alertText}>
                      Your Stripe account is connected and ready to receive payments.
                    </Text>
                  </View>
                ) : (
                  <View style={[styles.alertContainer, styles.warningAlert]}>
                    <Ionicons name="warning" size={20} color={Colors.warning} />
                    <Text style={styles.alertText}>
                      Complete your Stripe onboarding to enable payments.
                    </Text>
                  </View>
                )}
                {/* Payout Account Verification Status */}
                {settings && (
                  <View style={[
                    styles.verificationAlert,
                    settings.isVerified ? styles.verificationAlertSuccess : styles.verificationAlertWarning
                  ]}>
                    <Ionicons
                      name={settings.isVerified ? "checkmark-circle" : "alert-circle"}
                      size={20}
                      color={settings.isVerified ? Colors.success : Colors.warning}
                    />
                    <View style={styles.verificationAlertContent}>
                      <Text style={[
                        styles.verificationAlertText,
                        settings.isVerified ? styles.verificationAlertTextSuccess : styles.verificationAlertTextWarning
                      ]}>
                        {settings.isVerified
                          ? "Your payout account is verified. You can request payouts."
                          : "Your payout account is not verified. Please request verification to enable payouts."}
                      </Text>
                      {!settings.isVerified && (
                        <TouchableOpacity
                          style={styles.verificationButton}
                          onPress={handleRequestVerification}
                        >
                          <Text style={styles.verificationButtonText}>Request Verification</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                )}

                <View style={styles.stripeStatusGrid}>
                  <View style={styles.stripeStatusItem}>
                    <Text style={styles.stripeStatusLabel}>Account Status</Text>
                    <Text style={styles.stripeStatusValue}>
                      {stripeStatus.charges_enabled && stripeStatus.payouts_enabled ? 'Active' : 'Pending'}
                    </Text>
                  </View>
                  <View style={styles.stripeStatusItem}>
                    <Text style={styles.stripeStatusLabel}>Charges Enabled</Text>
                    <View style={[styles.badge, stripeStatus.charges_enabled ? styles.badgeSuccess : styles.badgeSecondary]}>
                      <Text style={[styles.badgeText, stripeStatus.charges_enabled && styles.badgeTextSuccess]}>
                        {stripeStatus.charges_enabled ? 'Yes' : 'No'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.stripeStatusItem}>
                    <Text style={styles.stripeStatusLabel}>Payouts Enabled</Text>
                    <View style={[styles.badge, stripeStatus.payouts_enabled ? styles.badgeSuccess : styles.badgeSecondary]}>
                      <Text style={[styles.badgeText, stripeStatus.payouts_enabled && styles.badgeTextSuccess]}>
                        {stripeStatus.payouts_enabled ? 'Yes' : 'No'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.stripeStatusItem}>
                    <Text style={styles.stripeStatusLabel}>Onboarding</Text>
                    <View style={[styles.badge, stripeStatus.details_submitted ? styles.badgeSuccess : styles.badgeSecondary]}>
                      <Text style={[styles.badgeText, stripeStatus.details_submitted && styles.badgeTextSuccess]}>
                        {stripeStatus.details_submitted ? 'Complete' : 'Incomplete'}
                      </Text>
                    </View>
                  </View>
                </View>

                {(!stripeStatus.charges_enabled || !stripeStatus.payouts_enabled || !stripeStatus.details_submitted) && (
                  <View style={styles.connectActions}>
                    <TouchableOpacity
                      style={styles.connectButton}
                      onPress={handleConnectStripe}
                      disabled={loadingStripe}
                    >
                      {loadingStripe ? (
                        <ActivityIndicator color={Colors.primaryForeground} />
                      ) : (
                        <>
                          <Ionicons name="link" size={20} color={Colors.primaryForeground} />
                          <Text style={styles.connectButtonText}>
                            {stripeStatus.charges_enabled ? 'Complete Additional Verification' : 'Complete Stripe Onboarding'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.stripeContent}>
                {/* Payout Account Verification Status */}
                {settings && (
                  <View style={[
                    styles.verificationAlert,
                    settings.isVerified ? styles.verificationAlertSuccess : styles.verificationAlertWarning
                  ]}>
                    <Ionicons
                      name={settings.isVerified ? "checkmark-circle" : "alert-circle"}
                      size={20}
                      color={settings.isVerified ? Colors.success : Colors.warning}
                    />
                    <View style={styles.verificationAlertContent}>
                      <Text style={[
                        styles.verificationAlertText,
                        settings.isVerified ? styles.verificationAlertTextSuccess : styles.verificationAlertTextWarning
                      ]}>
                        {settings.isVerified
                          ? "Your payout account is verified. You can request payouts."
                          : "Your payout account is not verified. Please request verification to enable payouts."}
                      </Text>
                      {!settings.isVerified && (
                        <TouchableOpacity
                          style={styles.verificationButton}
                          onPress={handleRequestVerification}
                        >
                          <Text style={styles.verificationButtonText}>Request Verification</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                )}
                <Text style={styles.stripeDescription}>
                  Connect your Stripe account to receive automatic payouts. You'll be redirected to Stripe to complete the setup.
                </Text>
                <View style={styles.connectActions}>
                  <TouchableOpacity
                    style={styles.connectButton}
                    onPress={handleConnectStripe}
                    disabled={loadingStripe}
                  >
                    {loadingStripe ? (
                      <ActivityIndicator color={Colors.primaryForeground} />
                    ) : (
                      <>
                        <Ionicons name="card" size={20} color={Colors.primaryForeground} />
                        <Text style={styles.connectButtonText}>Connect Stripe Account (OAuth)</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Payouts History */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payout History</Text>
          {payouts.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="receipt-outline" size={48} color={Colors.mutedForeground} />
              <Text style={styles.emptyText}>No payouts yet</Text>
            </View>
          ) : (
            payouts.map((payout) => (
              <View key={payout.id} style={styles.payoutCard}>
                <View style={styles.payoutHeader}>
                  <View>
                    <Text style={styles.payoutAmount}>
                      £{payout.amount.toFixed(2)} {payout.currency || 'GBP'}
                    </Text>
                    <Text style={styles.payoutDate}>
                      {new Date(payout.created_at).toLocaleDateString()} at {new Date(payout.created_at).toLocaleTimeString()}
                    </Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: getStatusColor(payout.status) + '20' }]}>
                    <Text style={[styles.statusText, { color: getStatusColor(payout.status) }]}>
                      {payout.status}
                    </Text>
                  </View>
                </View>
                {payout.notes && (
                  <Text style={styles.payoutNotes}>{payout.notes}</Text>
                )}
                {payout.transaction_id && (
                  <Text style={styles.payoutTransaction}>
                    Transaction ID: {payout.transaction_id}
                  </Text>
                )}
                {payout.completed_at && (
                  <Text style={styles.payoutCompleted}>
                    Completed: {new Date(payout.completed_at).toLocaleDateString()}
                  </Text>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Request Payout Modal */}
      <Modal
        visible={requestModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setRequestModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Request Payout</Text>
              <TouchableOpacity onPress={() => setRequestModalOpen(false)}>
                <Ionicons name="close" size={24} color={Colors.foreground} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Currency *</Text>
                <View style={styles.currencySelector}>
                  {['GBP', 'USD', 'EUR'].map((currency) => (
                    <TouchableOpacity
                      key={currency}
                      style={[
                        styles.currencyOption,
                        requestForm.currency === currency && styles.currencyOptionSelected,
                      ]}
                      onPress={() => setRequestForm({ ...requestForm, currency })}
                    >
                      <Text
                        style={[
                          styles.currencyOptionText,
                          requestForm.currency === currency && styles.currencyOptionTextSelected,
                        ]}
                      >
                        {currency}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Amount *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter amount"
                  placeholderTextColor={Colors.mutedForeground}
                  value={requestForm.amount}
                  onChangeText={(text) => setRequestForm({ ...requestForm, amount: text })}
                  keyboardType="decimal-pad"
                />
                {earnings && (
                  <Text style={styles.helperText}>
                    Available: £{earnings.availableBalance.toFixed(2)}
                  </Text>
                )}
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Notes (optional)</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Add any notes"
                  placeholderTextColor={Colors.mutedForeground}
                  value={requestForm.notes}
                  onChangeText={(text) => setRequestForm({ ...requestForm, notes: text })}
                  multiline
                  numberOfLines={3}
                />
              </View>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setRequestModalOpen(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                onPress={handleRequestPayout}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={Colors.primaryForeground} />
                ) : (
                  <Text style={styles.submitButtonText}>Request</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Payout Settings Modal */}
      <Modal
        visible={settingsModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSettingsModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Payout Settings</Text>
              <TouchableOpacity onPress={() => setSettingsModalOpen(false)}>
                <Ionicons name="close" size={24} color={Colors.foreground} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Payout Method *</Text>
                <View style={styles.pickerContainer}>
                  <TouchableOpacity
                    style={[
                      styles.pickerOption,
                      settingsForm.payoutMethod === 'bank' && styles.pickerOptionSelected,
                    ]}
                    onPress={() => setSettingsForm({ ...settingsForm, payoutMethod: 'bank' })}
                  >
                    <Text
                      style={[
                        styles.pickerOptionText,
                        settingsForm.payoutMethod === 'bank' && styles.pickerOptionTextSelected,
                      ]}
                    >
                      Bank Transfer
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.pickerOption,
                      settingsForm.payoutMethod === 'paypal' && styles.pickerOptionSelected,
                    ]}
                    onPress={() => setSettingsForm({ ...settingsForm, payoutMethod: 'paypal' })}
                  >
                    <Text
                      style={[
                        styles.pickerOptionText,
                        settingsForm.payoutMethod === 'paypal' && styles.pickerOptionTextSelected,
                      ]}
                    >
                      PayPal
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.pickerOption,
                      settingsForm.payoutMethod === 'stripe' && styles.pickerOptionSelected,
                    ]}
                    onPress={() => setSettingsForm({ ...settingsForm, payoutMethod: 'stripe' })}
                  >
                    <Text
                      style={[
                        styles.pickerOptionText,
                        settingsForm.payoutMethod === 'stripe' && styles.pickerOptionTextSelected,
                      ]}
                    >
                      Stripe
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {settingsForm.payoutMethod === 'bank' && (
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Account Number</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter account number"
                    placeholderTextColor={Colors.mutedForeground}
                    value={settingsForm.accountDetails.accountNumber || ''}
                    onChangeText={(text) =>
                      setSettingsForm({
                        ...settingsForm,
                        accountDetails: {
                          ...settingsForm.accountDetails,
                          accountNumber: text,
                        },
                      })
                    }
                    keyboardType="numeric"
                  />
                  <Text style={styles.label}>Sort Code</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter sort code"
                    placeholderTextColor={Colors.mutedForeground}
                    value={settingsForm.accountDetails.sortCode || ''}
                    onChangeText={(text) =>
                      setSettingsForm({
                        ...settingsForm,
                        accountDetails: {
                          ...settingsForm.accountDetails,
                          sortCode: text,
                        },
                      })
                    }
                    keyboardType="numeric"
                  />
                </View>
              )}

              {settingsForm.payoutMethod === 'paypal' && (
                <View style={styles.formGroup}>
                  <Text style={styles.label}>PayPal Email</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter PayPal email"
                    placeholderTextColor={Colors.mutedForeground}
                    value={settingsForm.accountDetails.email || ''}
                    onChangeText={(text) =>
                      setSettingsForm({
                        ...settingsForm,
                        accountDetails: {
                          ...settingsForm.accountDetails,
                          email: text,
                        },
                      })
                    }
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              )}

              {settingsForm.payoutMethod === 'stripe' && (
                <View style={styles.formGroup}>
                  <Text style={styles.helperText}>
                    Stripe payouts are handled automatically through your connected Stripe account.
                    Make sure your Stripe account is connected above.
                  </Text>
                </View>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setSettingsModalOpen(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitButton, savingSettings && styles.submitButtonDisabled]}
                onPress={handleSaveSettings}
                disabled={savingSettings}
              >
                {savingSettings ? (
                  <ActivityIndicator color={Colors.primaryForeground} />
                ) : (
                  <Text style={styles.submitButtonText}>Save Settings</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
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
  content: {
    flex: 1,
  },
  earningsSection: {
    padding: Spacing.md,
  },
  earningsCard: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  earningsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  earningsTitle: {
    fontSize: Typography.sizes.base,
    color: Colors.primaryForeground,
    opacity: 0.9,
  },
  earningsAmount: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.primaryForeground,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  statCard: {
    width: '47%',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xs,
  },
  statValue: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  actionsContainer: {
    gap: Spacing.sm,
  },
  requestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  requestButtonDisabled: {
    opacity: 0.5,
  },
  requestButtonText: {
    color: Colors.primary,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.bold,
  },
  settingsButton: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  settingsButtonText: {
    color: Colors.foreground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  section: {
    padding: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.md,
  },
  emptyContainer: {
    padding: Spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    marginTop: Spacing.md,
  },
  payoutCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  payoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  payoutAmount: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  payoutDate: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  statusBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  statusText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    textTransform: 'capitalize',
  },
  payoutNotes: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
    marginTop: Spacing.sm,
    fontStyle: 'italic',
  },
  payoutTransaction: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
  },
  payoutCompleted: {
    fontSize: Typography.sizes.xs,
    color: Colors.success,
    marginTop: Spacing.xs,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.md,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  modalBody: {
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
    backgroundColor: Colors.background,
    color: Colors.foreground,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  helperText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  submitButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: Typography.sizes.base,
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
  stripeCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  stripeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  stripeHeaderText: {
    flex: 1,
  },
  stripeTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  stripeSubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  stripeContent: {
    gap: Spacing.md,
  },
  alertContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  successAlert: {
    backgroundColor: Colors.success + '20',
    borderWidth: 1,
    borderColor: Colors.success + '40',
  },
  warningAlert: {
    backgroundColor: Colors.warning + '20',
    borderWidth: 1,
    borderColor: Colors.warning + '40',
  },
  alertText: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
  },
  stripeStatusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  stripeStatusItem: {
    width: '47%',
  },
  stripeStatusLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xs,
  },
  stripeStatusValue: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  badge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    alignSelf: 'flex-start',
  },
  badgeSuccess: {
    backgroundColor: Colors.success + '20',
  },
  badgeSecondary: {
    backgroundColor: Colors.muted + '20',
  },
  badgeText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.mutedForeground,
  },
  badgeTextSuccess: {
    color: Colors.success,
  },
  stripeDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.md,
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
  connectButtonText: {
    fontSize: Typography.sizes.base,
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
  connectActions: {
    gap: Spacing.sm,
  },
  connectButtonOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  connectButtonTextOutline: {
    fontSize: Typography.sizes.base,
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
  manualLinkContainer: {
    padding: Spacing.md,
    backgroundColor: Colors.muted + '20',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  linkAccountButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  linkAccountButtonDisabled: {
    opacity: 0.6,
  },
  linkAccountButtonText: {
    fontSize: Typography.sizes.base,
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
  currencySelector: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  currencyOption: {
    flex: 1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    backgroundColor: Colors.card,
  },
  currencyOptionSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  currencyOptionText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    fontWeight: Typography.weights.medium,
  },
  currencyOptionTextSelected: {
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.bold,
  },
  pickerContainer: {
    gap: Spacing.sm,
  },
  pickerOption: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  pickerOptionSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  pickerOptionText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    fontWeight: Typography.weights.medium,
  },
  pickerOptionTextSelected: {
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.bold,
  },
  verificationAlert: {
    flexDirection: 'row',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  verificationAlertSuccess: {
    backgroundColor: Colors.success + '20',
    borderWidth: 1,
    borderColor: Colors.success,
  },
  verificationAlertWarning: {
    backgroundColor: Colors.warning + '20',
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  verificationAlertContent: {
    flex: 1,
  },
  verificationAlertText: {
    fontSize: Typography.sizes.sm,
    marginBottom: Spacing.xs,
  },
  verificationAlertTextSuccess: {
    color: Colors.success,
  },
  verificationAlertTextWarning: {
    color: Colors.warning,
  },
  verificationButton: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary,
    marginTop: Spacing.xs,
  },
  verificationButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
});

