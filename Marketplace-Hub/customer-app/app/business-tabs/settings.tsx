import { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

export default function BusinessSettingsScreen() {
  const router = useRouter();
  const { complete_profile: completeProfileParam } = useLocalSearchParams<{ complete_profile?: string }>();
  const { isBusiness, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    businessName: '',
    businessAddress: '',
    postcode: '',
    city: '',
    phone: '',
    sameDayPickupAllowed: true,
    cutoffTime: '',
  });
  const [bannerImage, setBannerImage] = useState<string | null>(null);
  const [uploadedBanner, setUploadedBanner] = useState<{ uri: string; base64: string } | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [bannerSuccess, setBannerSuccess] = useState(false);

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login');
      return;
    }
    loadProfile();
  }, [isBusiness]);

  const loadProfile = async () => {
    try {
      const response = await apiClient.get<{
        business_name?: string;
        business_address?: string;
        postcode?: string;
        city?: string;
        phone?: string;
        banner_image?: string;
        same_day_pickup_allowed?: boolean;
        cutoff_time?: string;
      }>('/business/profile');
      if (response.success && response.data) {
        const business = response.data;
        setFormData({
          businessName: business?.business_name || '',
          businessAddress: business?.business_address || '',
          postcode: business?.postcode || '',
          city: business?.city || '',
          phone: business?.phone || '',
          sameDayPickupAllowed: business?.same_day_pickup_allowed !== false,
          cutoffTime: business?.cutoff_time ? business.cutoff_time.substring(0, 5) : '', // Convert HH:MM:SS to HH:MM
        });
        setBannerImage(business?.banner_image || null);
      } else {
        setError(response.message || 'Failed to load profile');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBannerUpload = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant camera roll permissions to upload images');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 1], // Banner aspect ratio
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        
        // Validate file size (max 5MB)
        if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
          Alert.alert('Error', 'Image size must be less than 5MB');
          return;
        }

        if (asset.base64) {
          const dataUrl = `data:image/${asset.uri.split('.').pop()?.toLowerCase() || 'jpeg'};base64,${asset.base64}`;
          setUploadedBanner({
            uri: asset.uri,
            base64: dataUrl,
          });
          setError(null);
        }
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to pick image');
    }
  };

  const handleRemoveBanner = () => {
    setUploadedBanner(null);
  };

  const handleBannerSubmit = async () => {
    if (!uploadedBanner) return;

    setSavingBanner(true);
    setError(null);
    setBannerSuccess(false);

    try {
      const response = await apiClient.put('/business/banner', {
        bannerImage: uploadedBanner.base64,
      });

      if (response.success) {
        setBannerImage(uploadedBanner.base64);
        setBannerSuccess(true);
        Alert.alert('Success', 'Banner image updated successfully');
        setTimeout(() => setBannerSuccess(false), 3000);
        setUploadedBanner(null);
      } else {
        Alert.alert('Error', response.message || 'Failed to update banner image');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update banner image');
    } finally {
      setSavingBanner(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const response = await apiClient.put('/business/settings', formData);
      if (response.success) {
        setSuccess(true);
        Alert.alert('Success', 'Settings updated successfully');
        setTimeout(() => setSuccess(false), 3000);
      } else {
        Alert.alert('Error', response.message || 'Failed to update settings');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await logout();
              router.replace('/business-auth/login');
            } catch (error) {
              Alert.alert('Error', 'Failed to logout');
            }
          },
        },
      ]
    );
  };

  const profileIncomplete =
    !formData.businessName?.trim() ||
    (!formData.postcode?.trim() && !formData.city?.trim());
  const showCompleteProfileBanner = completeProfileParam === '1' || profileIncomplete;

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
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.subtitle}>Manage your store settings</Text>
      </View>

      {showCompleteProfileBanner && (
        <View style={styles.completeProfileBanner}>
          <Ionicons name="information-circle" size={22} color={Colors.primary} style={styles.completeProfileIcon} />
          <View>
            <Text style={styles.completeProfileTitle}>Complete your business profile</Text>
            <Text style={styles.completeProfileText}>
              Add the details below so customers can find you and your shop can be approved. You need: <Text style={styles.completeProfileBold}>Business name</Text>, and either <Text style={styles.completeProfileBold}>postcode</Text> or <Text style={styles.completeProfileBold}>city</Text>. Address and phone help customers reach you.
            </Text>
          </View>
        </View>
      )}

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {success && (
        <View style={styles.successContainer}>
          <Text style={styles.successText}>Settings saved successfully!</Text>
        </View>
      )}

      {bannerSuccess && (
        <View style={styles.successContainer}>
          <Text style={styles.successText}>Banner image updated successfully!</Text>
        </View>
      )}

      {/* Banner Image Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="image" style={{ marginRight: Spacing.sm, marginBottom: Spacing.md }} size={20} color={Colors.primary} />
          <Text style={styles.sectionTitle}>Store Banner Image</Text>
        </View>
        <Text style={styles.sectionDescription}>
          Upload a banner image for your public store profile (recommended: 1200x300px)
        </Text>

        {/* Current Banner Preview */}
        {(bannerImage || uploadedBanner) && (
          <View style={styles.bannerPreviewContainer}>
            <Image
              source={{ uri: uploadedBanner?.uri || bannerImage || '' }}
              style={styles.bannerPreview}
              resizeMode="cover"
            />
            {uploadedBanner && (
              <TouchableOpacity
                style={styles.removeBannerButton}
                onPress={handleRemoveBanner}
              >
                <Ionicons name="close-circle" size={24} color={Colors.destructive} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Upload Area */}
        <TouchableOpacity
          style={styles.uploadArea}
          onPress={handleBannerUpload}
          disabled={savingBanner}
        >
          {uploadedBanner ? (
            <View style={styles.uploadAreaContent}>
              <Ionicons name="checkmark-circle" size={32} color={Colors.success} />
              <Text style={styles.uploadAreaText}>New banner selected</Text>
              <Text style={styles.uploadAreaSubtext}>Click save to update</Text>
            </View>
          ) : (
            <View style={styles.uploadAreaContent}>
              <Ionicons name="cloud-upload-outline" size={32} color={Colors.mutedForeground} />
              <Text style={styles.uploadAreaText}>
                {bannerImage ? 'Click to change banner image' : 'Click to upload banner image'}
              </Text>
              <Text style={styles.uploadAreaSubtext}>PNG, JPG up to 5MB</Text>
            </View>
          )}
        </TouchableOpacity>

        {uploadedBanner && (
          <TouchableOpacity
            style={[styles.saveBannerButton, savingBanner && styles.saveBannerButtonDisabled]}
            onPress={handleBannerSubmit}
            disabled={savingBanner}
          >
            {savingBanner ? (
              <ActivityIndicator color={Colors.primaryForeground} />
            ) : (
              <Text style={styles.saveBannerButtonText}>Save Banner Image</Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Business Information */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Business Information</Text>
        
        <View style={styles.formGroup}>
          <Text style={styles.label}>Business Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Pollen Bakery"
            placeholderTextColor={Colors.mutedForeground}
            value={formData.businessName}
            onChangeText={(text) => setFormData({ ...formData, businessName: text })}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Business Address</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 123 High Street"
            placeholderTextColor={Colors.mutedForeground}
            value={formData.businessAddress}
            onChangeText={(text) => setFormData({ ...formData, businessAddress: text })}
          />
        </View>

        <View style={styles.formRow}>
          <View style={[styles.formGroup, { flex: 1, marginRight: Spacing.sm }]}>
            <Text style={styles.label}>Postcode</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. M1 1AA"
              placeholderTextColor={Colors.mutedForeground}
              value={formData.postcode}
              onChangeText={(text) => setFormData({ ...formData, postcode: text })}
            />
          </View>
          <View style={[styles.formGroup, { flex: 1, marginLeft: Spacing.sm }]}>
            <Text style={styles.label}>City</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Manchester"
              placeholderTextColor={Colors.mutedForeground}
              value={formData.city}
              onChangeText={(text) => setFormData({ ...formData, city: text })}
            />
          </View>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Phone</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 0161 234 5678"
            placeholderTextColor={Colors.mutedForeground}
            value={formData.phone}
            onChangeText={(text) => setFormData({ ...formData, phone: text })}
            keyboardType="phone-pad"
          />
        </View>
      </View>

      {/* Same-Day Pickup Settings */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="time-outline" style={{ marginRight: Spacing.sm, marginBottom: Spacing.md }} size={20} color={Colors.primary} />
          <Text style={styles.sectionTitle}>Same-Day Pickup Settings</Text>
        </View>
        <Text style={styles.sectionDescription}>
          Configure when customers can book same-day pickup
        </Text>

        <View style={styles.formGroup}>
          <TouchableOpacity
            style={styles.checkboxContainer}
            onPress={() => setFormData({ ...formData, sameDayPickupAllowed: !formData.sameDayPickupAllowed })}
          >
            <View style={[styles.checkbox, formData.sameDayPickupAllowed && styles.checkboxChecked]}>
              {formData.sameDayPickupAllowed && (
                <Ionicons name="checkmark" size={16} color={Colors.primaryForeground} />
              )}
            </View>
            <Text style={styles.checkboxLabel}>Allow same-day pickup</Text>
          </TouchableOpacity>
          <Text style={styles.helperText}>
            If disabled, customers can only book from tomorrow onwards
          </Text>
        </View>

        {formData.sameDayPickupAllowed && (
          <View style={styles.formGroup}>
            <Text style={styles.label}>Cutoff Time</Text>
            <TextInput
              style={styles.input}
              placeholder="HH:MM (e.g., 14:00)"
              placeholderTextColor={Colors.mutedForeground}
              value={formData.cutoffTime}
              onChangeText={(text) => {
                // Allow only time format (HH:MM)
                const timeRegex = /^([0-1]?[0-9]|2[0-3]):?([0-5]?[0-9])?$/;
                if (text === '' || timeRegex.test(text.replace(':', ''))) {
                  // Format as user types: add colon after 2 digits
                  let formatted = text.replace(/[^\d]/g, '');
                  if (formatted.length > 2) {
                    formatted = formatted.substring(0, 2) + ':' + formatted.substring(2, 4);
                  }
                  setFormData({ ...formData, cutoffTime: formatted });
                }
              }}
              keyboardType="numeric"
              maxLength={5}
            />
            <Text style={styles.helperText}>
              After this time, same-day pickup will be disabled. The earliest available pickup date will move to the next day. (e.g., 14:00 means no same-day orders after 2:00 PM)
            </Text>
          </View>
        )}
      </View>

      {/* Actions */}
      <View style={styles.actionsSection}>
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={Colors.primaryForeground} />
          ) : (
            <Text style={styles.saveButtonText}>Save Changes</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => router.push('/business-tabs/settings/square')}
        >
          <Ionicons name="card" size={24} color={Colors.primary} />
          <Text style={styles.menuItemText}>Square Settings</Text>
          <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => router.push('/business-tabs/settings/shopify')}
        >
          <Ionicons name="storefront" size={24} color={Colors.primary} />
          <Text style={styles.menuItemText}>Shopify Settings</Text>
          <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => router.push('/business-tabs/posts')}
        >
          <Ionicons name="images" size={24} color={Colors.primary} />
          <Text style={styles.menuItemText}>Social Media Posts</Text>
          <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => router.push('/business-tabs/payouts')}
        >
          <Ionicons name="wallet" size={24} color={Colors.primary} />
          <Text style={styles.menuItemText}>Payouts</Text>
          <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
        </TouchableOpacity>

        {/* Legal Section */}
        <View style={styles.legalSection}>
          <Text style={styles.legalSectionTitle}>Legal</Text>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/privacy')}
          >
            <Ionicons name="document-text" size={24} color={Colors.primary} />
            <Text style={styles.menuItemText}>Privacy Policy</Text>
            <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/terms')}
          >
            <Ionicons name="document-text" size={24} color={Colors.primary} />
            <Text style={styles.menuItemText}>Terms & Conditions</Text>
            <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/cookies')}
          >
            <Ionicons name="document-text" size={24} color={Colors.primary} />
            <Text style={styles.menuItemText}>Cookie Policy</Text>
            <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.menuItem, styles.logoutItem]}
          onPress={handleLogout}
        >
          <Ionicons name="log-out" size={24} color={Colors.destructive} />
          <Text style={[styles.menuItemText, { color: Colors.destructive }]}>Logout</Text>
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
  successContainer: {
    margin: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.success + '20',
    borderRadius: BorderRadius.md,
  },
  successText: {
    color: Colors.success,
    fontSize: Typography.sizes.sm,
  },
  completeProfileBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    margin: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.primary + '15',
    borderRadius: BorderRadius.md,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
  },
  completeProfileIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  completeProfileTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  completeProfileText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    lineHeight: 20,
  },
  completeProfileBold: {
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  sectionDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.md,
  },
  bannerPreviewContainer: {
    position: 'relative',
    width: '100%',
    height: 150,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  bannerPreview: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.muted,
  },
  removeBannerButton: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    backgroundColor: Colors.card + 'CC',
    borderRadius: BorderRadius.full,
    padding: Spacing.xs,
  },
  uploadArea: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
    marginBottom: Spacing.md,
    minHeight: 120,
  },
  uploadAreaContent: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  uploadAreaText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    textAlign: 'center',
  },
  uploadAreaSubtext: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  saveBannerButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  saveBannerButtonDisabled: {
    opacity: 0.6,
  },
  saveBannerButtonText: {
    color: Colors.primaryForeground,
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
  formGroup: {
    marginBottom: Spacing.md,
  },
  formRow: {
    flexDirection: 'row',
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
  actionsSection: {
    padding: Spacing.md,
  },
  saveButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  menuItemText: {
    flex: 1,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    marginLeft: Spacing.md,
  },
  logoutItem: {
    borderColor: Colors.destructive + '40',
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: BorderRadius.sm,
    marginRight: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
  },
  checkboxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  checkboxLabel: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    flex: 1,
  },
  helperText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
    marginLeft: 32, // Align with checkbox label
  },
  legalSection: {
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  legalSectionTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.mutedForeground,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
});

