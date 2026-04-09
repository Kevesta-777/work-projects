import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  TouchableWithoutFeedback,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { apiClient } from '@/lib/api';
import { Category } from '@/types/product';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

interface SelectedImage {
  uri: string;
  type: 'upload' | 'url';
  base64?: string;
}

interface Service {
  id: string;
  name: string;
  description?: string;
  price: number;
  category: string;
  images: string[];
  duration_minutes: number;
  max_participants: number;
  requires_staff: boolean;
  location_type: 'onsite' | 'customer_address' | 'online';
}

interface CreateServiceModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  service?: Service | null;
}

export default function CreateServiceModal({
  visible,
  onClose,
  onSuccess,
  service,
}: CreateServiceModalProps) {
  const isEditMode = !!service;
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    category: '',
    duration_minutes: '60',
    max_participants: '1',
    requires_staff: false,
    location_type: 'onsite' as 'onsite' | 'customer_address' | 'online',
    imageUrl: '',
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageMethod, setImageMethod] = useState<'url' | 'upload'>('upload');
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);

  useEffect(() => {
    (async () => {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          console.log('Media library permission not granted');
        }
      }
    })();
  }, []);

  useEffect(() => {
    if (visible) {
      fetchCategories();
      if (isEditMode && service) {
        setFormData({
          name: service.name || '',
          description: service.description || '',
          price: service.price?.toString() || '',
          category: service.category || '',
          duration_minutes: service.duration_minutes?.toString() || '60',
          max_participants: service.max_participants?.toString() || '1',
          requires_staff: service.requires_staff || false,
          location_type: service.location_type || 'onsite',
          imageUrl: service.images?.[0] || '',
        });
        if (service.images?.[0]) {
          setSelectedImages([{ uri: service.images[0], type: 'url' }]);
          setImageMethod('url');
        } else {
          setSelectedImages([]);
        }
      } else {
        setFormData({
          name: '',
          description: '',
          price: '',
          category: '',
          duration_minutes: '60',
          max_participants: '1',
          requires_staff: false,
          location_type: 'onsite',
          imageUrl: '',
        });
        setSelectedImages([]);
        setImageMethod('upload');
      }
      setError(null);
    }
  }, [visible, service, isEditMode]);

  const fetchCategories = async () => {
    setLoadingCategories(true);
    try {
      const response = await apiClient.get<Category[]>('/categories');
      if (response.success && Array.isArray(response.data)) {
        setCategories(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch categories:', err);
    } finally {
      setLoadingCategories(false);
    }
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets) {
        const newImages: SelectedImage[] = result.assets.map((asset) => ({
          uri: asset.uri,
          type: 'upload' as const,
          base64: asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : undefined,
        }));
        setSelectedImages((prev) => [...prev, ...newImages]);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to pick image');
    }
  };

  const removeImage = (index: number) => {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const addImageUrl = () => {
    Alert.prompt(
      'Add Image URL',
      'Enter the image URL:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add',
          onPress: (url: string | undefined) => {
            if (url && url.trim()) {
              setSelectedImages((prev) => [
                ...prev,
                { uri: url.trim(), type: 'url' },
              ]);
            }
          },
        },
      ],
      'plain-text'
    );
  };

  const handleSubmit = async () => {
    setError(null);

    if (!formData.name.trim()) {
      setError('Service name is required');
      return;
    }
    if (!formData.description.trim()) {
      setError('Description is required');
      return;
    }
    if (!formData.price.trim() || parseFloat(formData.price) <= 0) {
      setError('Valid price is required');
      return;
    }
    if (!formData.duration_minutes.trim() || parseInt(formData.duration_minutes) <= 0) {
      setError('Valid duration is required');
      return;
    }
    if (!formData.max_participants.trim() || parseInt(formData.max_participants) < 1) {
      setError('Max participants must be at least 1');
      return;
    }
    if (!formData.category) {
      setError('Category is required');
      return;
    }

    setLoading(true);
    setUploadingImages(true);

    try {
      let images: string[] = [];

      if (selectedImages.length > 0) {
        for (const img of selectedImages) {
          if (img.type === 'url') {
            images.push(img.uri);
          } else if (img.type === 'upload' && img.base64) {
            images.push(img.base64);
          }
        }
      }

      if (formData.imageUrl.trim() && !selectedImages.some(img => img.uri === formData.imageUrl.trim())) {
        images.push(formData.imageUrl.trim());
      }

      const url = isEditMode
        ? `/services/${service.id}`
        : '/services';
      const method = isEditMode ? 'PUT' : 'POST';

      const response = method === 'POST'
        ? await apiClient.post(url, {
            name: formData.name.trim(),
            description: formData.description.trim(),
            price: parseFloat(formData.price),
            category: formData.category,
            images,
            durationMinutes: parseInt(formData.duration_minutes),
            maxParticipants: parseInt(formData.max_participants),
            requiresStaff: formData.requires_staff,
            locationType: formData.location_type,
          })
        : await apiClient.put(url, {
            name: formData.name.trim(),
            description: formData.description.trim(),
            price: parseFloat(formData.price),
            category: formData.category,
            images,
            durationMinutes: parseInt(formData.duration_minutes),
            maxParticipants: parseInt(formData.max_participants),
            requiresStaff: formData.requires_staff,
            locationType: formData.location_type,
          });

      if (response.success) {
        Alert.alert('Success', `Service ${isEditMode ? 'updated' : 'created'} successfully`);
        onSuccess();
        onClose();
        setFormData({
          name: '',
          description: '',
          price: '',
          category: '',
          duration_minutes: '60',
          max_participants: '1',
          requires_staff: false,
          location_type: 'onsite',
          imageUrl: '',
        });
        setSelectedImages([]);
        setImageMethod('upload');
      } else {
        setError(response.message || `Failed to ${isEditMode ? 'update' : 'create'} service`);
      }
    } catch (err: any) {
      setError(err.message || `Failed to ${isEditMode ? 'update' : 'create'} service`);
    } finally {
      setLoading(false);
      setUploadingImages(false);
    }
  };

  const getLocationTypeLabel = (type: string) => {
    switch (type) {
      case 'onsite':
        return 'At Business';
      case 'customer_address':
        return 'At Customer';
      case 'online':
        return 'Online';
      default:
        return type;
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {isEditMode ? 'Edit Service' : 'Create New Service'}
                </Text>
                <TouchableOpacity onPress={onClose}>
                  <Ionicons name="close" size={24} color={Colors.foreground} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                {error && (
                  <View style={styles.errorContainer}>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Service Name *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., Professional Haircut"
                    placeholderTextColor={Colors.mutedForeground}
                    value={formData.name}
                    onChangeText={(text) => setFormData({ ...formData, name: text })}
                    editable={!loading}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Description *</Text>
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Describe your service..."
                    placeholderTextColor={Colors.mutedForeground}
                    value={formData.description}
                    onChangeText={(text) => setFormData({ ...formData, description: text })}
                    multiline
                    numberOfLines={4}
                    editable={!loading}
                  />
                </View>

                <View style={styles.row}>
                  <View style={[styles.formGroup, styles.halfWidth]}>
                    <Text style={styles.label}>Price (£) *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="0.00"
                      placeholderTextColor={Colors.mutedForeground}
                      value={formData.price}
                      onChangeText={(text) => setFormData({ ...formData, price: text })}
                      keyboardType="decimal-pad"
                      editable={!loading}
                    />
                  </View>

                  <View style={[styles.formGroup, styles.halfWidth]}>
                    <Text style={styles.label}>
                      <Ionicons name="time-outline" size={14} /> Duration (min) *
                    </Text>
                    <TextInput
                      style={styles.input}
                      placeholder="60"
                      placeholderTextColor={Colors.mutedForeground}
                      value={formData.duration_minutes}
                      onChangeText={(text) => setFormData({ ...formData, duration_minutes: text })}
                      keyboardType="numeric"
                      editable={!loading}
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={[styles.formGroup, styles.halfWidth]}>
                    <Text style={styles.label}>
                      <Ionicons name="people-outline" size={14} /> Max Participants
                    </Text>
                    <TextInput
                      style={styles.input}
                      placeholder="1"
                      placeholderTextColor={Colors.mutedForeground}
                      value={formData.max_participants}
                      onChangeText={(text) => setFormData({ ...formData, max_participants: text })}
                      keyboardType="numeric"
                      editable={!loading}
                    />
                  </View>

                  <View style={[styles.formGroup, styles.halfWidth]}>
                    <Text style={styles.label}>
                      <Ionicons name="location-outline" size={14} /> Location Type *
                    </Text>
                    <View style={styles.locationButtons}>
                      {(['onsite', 'customer_address', 'online'] as const).map((type) => (
                        <TouchableOpacity
                          key={type}
                          style={[
                            styles.locationButton,
                            formData.location_type === type && styles.locationButtonActive,
                          ]}
                          onPress={() => setFormData({ ...formData, location_type: type })}
                          disabled={loading}
                        >
                          <Text
                            style={[
                              styles.locationButtonText,
                              formData.location_type === type && styles.locationButtonTextActive,
                            ]}
                          >
                            {getLocationTypeLabel(type)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Category *</Text>
                  {loadingCategories ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoriesScroll}>
                      {categories.map((cat) => (
                        <TouchableOpacity
                          key={cat.id}
                          style={[
                            styles.categoryChip,
                            formData.category === cat.name && styles.categoryChipActive,
                          ]}
                          onPress={() => setFormData({ ...formData, category: cat.name })}
                          disabled={loading}
                        >
                          <Text
                            style={[
                              styles.categoryChipText,
                              formData.category === cat.name && styles.categoryChipTextActive,
                            ]}
                          >
                            {cat.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}
                </View>

                <View style={styles.formGroup}>
                  <TouchableOpacity
                    style={styles.checkboxRow}
                    onPress={() => setFormData({ ...formData, requires_staff: !formData.requires_staff })}
                    disabled={loading}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        formData.requires_staff && styles.checkboxChecked,
                      ]}
                    >
                      {formData.requires_staff && (
                        <Ionicons name="checkmark" size={16} color={Colors.primaryForeground} />
                      )}
                    </View>
                    <Text style={styles.checkboxLabel}>Requires Staff Member</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Service Image (Optional)</Text>
                  
                  <View style={styles.imageMethodButtons}>
                    <TouchableOpacity
                      style={[
                        styles.imageMethodButton,
                        imageMethod === 'upload' && styles.imageMethodButtonActive,
                      ]}
                      onPress={() => setImageMethod('upload')}
                      disabled={loading || uploadingImages}
                    >
                      <Ionicons
                        name="camera-outline"
                        size={16}
                        color={imageMethod === 'upload' ? Colors.primaryForeground : Colors.foreground}
                      />
                      <Text
                        style={[
                          styles.imageMethodButtonText,
                          imageMethod === 'upload' && styles.imageMethodButtonTextActive,
                        ]}
                      >
                        Upload
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.imageMethodButton,
                        imageMethod === 'url' && styles.imageMethodButtonActive,
                      ]}
                      onPress={() => setImageMethod('url')}
                      disabled={loading || uploadingImages}
                    >
                      <Ionicons
                        name="link-outline"
                        size={16}
                        color={imageMethod === 'url' ? Colors.primaryForeground : Colors.foreground}
                      />
                      <Text
                        style={[
                          styles.imageMethodButtonText,
                          imageMethod === 'url' && styles.imageMethodButtonTextActive,
                        ]}
                      >
                        URL
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {imageMethod === 'upload' && (
                    <View style={styles.uploadSection}>
                      <TouchableOpacity
                        style={styles.uploadButton}
                        onPress={pickImage}
                        disabled={loading || uploadingImages}
                      >
                        <Ionicons name="image-outline" size={24} color={Colors.primary} />
                        <Text style={styles.uploadButtonText}>
                          {uploadingImages ? 'Uploading...' : 'Select Images'}
                        </Text>
                        <Text style={styles.uploadHint}>Tap to choose from gallery</Text>
                      </TouchableOpacity>

                      {selectedImages.length > 0 && (
                        <View style={styles.imagePreviewContainer}>
                          {selectedImages.map((img, index) => (
                            <View key={index} style={styles.imagePreviewWrapper}>
                              <Image source={{ uri: img.uri }} style={styles.imagePreview} />
                              <TouchableOpacity
                                style={styles.removeImageButton}
                                onPress={() => removeImage(index)}
                                disabled={loading || uploadingImages}
                              >
                                <Ionicons name="close-circle" size={24} color={Colors.destructive} />
                              </TouchableOpacity>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  )}

                  {imageMethod === 'url' && (
                    <View style={styles.urlSection}>
                      <TouchableOpacity
                        style={styles.addUrlButton}
                        onPress={addImageUrl}
                        disabled={loading || uploadingImages}
                      >
                        <Ionicons name="add-circle-outline" size={20} color={Colors.primary} />
                        <Text style={styles.addUrlButtonText}>Add Image URL</Text>
                      </TouchableOpacity>

                      {selectedImages.length > 0 && (
                        <View style={styles.imagePreviewContainer}>
                          {selectedImages.map((img, index) => (
                            <View key={index} style={styles.imagePreviewWrapper}>
                              <Image source={{ uri: img.uri }} style={styles.imagePreview} />
                              <TouchableOpacity
                                style={styles.removeImageButton}
                                onPress={() => removeImage(index)}
                                disabled={loading || uploadingImages}
                              >
                                <Ionicons name="close-circle" size={24} color={Colors.destructive} />
                              </TouchableOpacity>
                            </View>
                          ))}
                        </View>
                      )}

                      <TextInput
                        style={[styles.input, { marginTop: Spacing.sm }]}
                        placeholder="Or enter image URL directly"
                        placeholderTextColor={Colors.mutedForeground}
                        value={formData.imageUrl}
                        onChangeText={(text) => setFormData({ ...formData, imageUrl: text })}
                        keyboardType="url"
                        autoCapitalize="none"
                        editable={!loading && !uploadingImages}
                      />
                    </View>
                  )}
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={onClose}
                  disabled={loading || uploadingImages}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.submitButton}
                  onPress={handleSubmit}
                  disabled={loading || uploadingImages}
                >
                  {loading || uploadingImages ? (
                    <ActivityIndicator color={Colors.primaryForeground} />
                  ) : (
                    <Text style={styles.submitButtonText}>
                      {isEditMode ? 'Update Service' : 'Create Service'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  modalBody: {
    padding: Spacing.lg,
    maxHeight: '70%',
  },
  errorContainer: {
    padding: Spacing.md,
    backgroundColor: Colors.destructive + '20',
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  errorText: {
    color: Colors.destructive,
    fontSize: Typography.sizes.sm,
  },
  formGroup: {
    marginBottom: Spacing.lg,
  },
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
  },
  input: {
    backgroundColor: Colors.input,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  halfWidth: {
    flex: 1,
  },
  categoriesScroll: {
    marginTop: Spacing.xs,
  },
  categoryChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.input,
    marginRight: Spacing.sm,
  },
  categoryChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  categoryChipText: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
  },
  categoryChipTextActive: {
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  checkboxLabel: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  locationButtons: {
    flexDirection: 'row',
    gap: Spacing.xs,
    flexWrap: 'wrap',
  },
  locationButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.input,
  },
  locationButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  locationButtonText: {
    fontSize: Typography.sizes.xs,
    color: Colors.foreground,
  },
  locationButtonTextActive: {
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
  imageMethodButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  imageMethodButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.input,
  },
  imageMethodButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  imageMethodButtonText: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
    fontWeight: Typography.weights.medium,
  },
  imageMethodButtonTextActive: {
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
  uploadSection: {
    marginTop: Spacing.sm,
  },
  uploadButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.input,
    gap: Spacing.xs,
  },
  uploadButtonText: {
    fontSize: Typography.sizes.base,
    color: Colors.primary,
    fontWeight: Typography.weights.medium,
  },
  uploadHint: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  urlSection: {
    marginTop: Spacing.sm,
  },
  addUrlButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.input,
    marginBottom: Spacing.sm,
  },
  addUrlButtonText: {
    fontSize: Typography.sizes.base,
    color: Colors.primary,
    fontWeight: Typography.weights.medium,
  },
  imagePreviewContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  imagePreviewWrapper: {
    position: 'relative',
    width: 100,
    height: 100,
  },
  imagePreview: {
    width: 100,
    height: 100,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.muted,
  },
  removeImageButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: Colors.card,
    borderRadius: 12,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: Spacing.md,
    padding: Spacing.lg,
    paddingBottom: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    backgroundColor: Colors.input,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cancelButtonText: {
    color: Colors.foreground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
  },
  submitButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    backgroundColor: Colors.primary,
  },
  submitButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
});

