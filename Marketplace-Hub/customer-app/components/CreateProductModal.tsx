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
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { apiClient } from '@/lib/api';
import { Product, Category } from '@/types/product';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

interface SelectedImage {
  uri: string;
  type: 'upload' | 'url';
  base64?: string;
}

interface CreateProductModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  product?: Product | null;
}

export default function CreateProductModal({
  visible,
  onClose,
  onSuccess,
  product,
}: CreateProductModalProps) {
  const router = useRouter();
  const isEditMode = !!product;
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    stock: '',
    category: '',
    imageUrl: '',
    syncFromEpos: false,
    squareItemId: '',
    shopifyProductId: '',
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageMethod, setImageMethod] = useState<'url' | 'upload'>('upload');
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [squareConnected, setSquareConnected] = useState(false);
  const [squareItems, setSquareItems] = useState<Array<{ id: string; name: string; price?: number }>>([]);
  const [loadingSquareItems, setLoadingSquareItems] = useState(false);
  const [shopifyConnected, setShopifyConnected] = useState(false);
  const [shopifyItems, setShopifyItems] = useState<Array<{ id: string; name: string; price?: number }>>([]);
  const [loadingShopifyItems, setLoadingShopifyItems] = useState(false);
  const [syncingItemDetails, setSyncingItemDetails] = useState(false);

  // Request permissions for image picker
  useEffect(() => {
    (async () => {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          // Permission not granted, but we'll handle it gracefully
          console.log('Media library permission not granted');
        }
      }
    })();
  }, []);

  useEffect(() => {
    if (visible) {
      fetchCategories();
      checkSquareStatus();
      checkShopifyStatus();
      if (isEditMode && product) {
        setFormData({
          name: product.name || '',
          description: product.description || '',
          price: product.price?.toString() || '',
          stock: product.stock?.toString() || '',
          category: product.category || '',
          imageUrl: product.image || '',
          syncFromEpos: (product as any).syncFromEpos || false,
          squareItemId: (product as any).squareItemId || '',
          shopifyProductId: (product as any).shopifyProductId || '',
        });
        // If product has images, set them as selected
        if (product.image) {
          setSelectedImages([{ uri: product.image, type: 'url' }]);
          setImageMethod('url');
        } else {
          setSelectedImages([]);
        }
      } else {
        setFormData({
          name: '',
          description: '',
          price: '',
          stock: '',
          category: '',
          imageUrl: '',
          syncFromEpos: false,
          squareItemId: '',
          shopifyProductId: '',
        });
        setSelectedImages([]);
        setImageMethod('upload');
      }
      setError(null);
    }
  }, [visible, product, isEditMode]);

  // Fetch Square items when sync is enabled and Square connected
  useEffect(() => {
    if (visible && squareConnected && formData.syncFromEpos && squareItems.length === 0) {
      fetchSquareItems();
    }
  }, [visible, squareConnected, formData.syncFromEpos]);

  // Fetch Shopify items when modal open and Shopify connected (so ready when user enables sync)
  useEffect(() => {
    if (visible && shopifyConnected && formData.shopifyProductId === '' && shopifyItems.length === 0) {
      fetchShopifyItems();
    }
  }, [visible, shopifyConnected]);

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

  const checkSquareStatus = async () => {
    try {
      const response = await apiClient.get<{ connected: boolean }>('/business/square/status');
      if (response.success && response.data) {
        setSquareConnected(response.data.connected || false);
      }
    } catch (err) {
      setSquareConnected(false);
    }
  };

  const checkShopifyStatus = async () => {
    try {
      const response = await apiClient.get<{ connected: boolean }>('/business/shopify/status');
      if (response.success && response.data) {
        setShopifyConnected(response.data.connected || false);
      }
    } catch (err) {
      setShopifyConnected(false);
    }
  };

  const fetchSquareItems = async () => {
    setLoadingSquareItems(true);
    try {
      const response = await apiClient.get<Array<{ id: string; name: string; price?: number }>>('/business/square/items');
      if (response.success && Array.isArray(response.data)) {
        setSquareItems(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch Square items:', err);
      setError('Failed to load Square items');
    } finally {
      setLoadingSquareItems(false);
    }
  };

  const fetchShopifyItems = async () => {
    setLoadingShopifyItems(true);
    try {
      const response = await apiClient.get<Array<{ id: string; name: string; price?: number }>>('/business/shopify/items');
      if (response.success && Array.isArray(response.data)) {
        setShopifyItems(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch Shopify items:', err);
      setError('Failed to load Shopify items');
    } finally {
      setLoadingShopifyItems(false);
    }
  };

  const handleSquareItemSelect = async (itemId: string) => {
    // Find the selected item in the squareItems array to get price immediately
    const selectedItem = squareItems.find(item => item.id === itemId);
    
    // Update formData with squareItemId and price; clear Shopify when selecting Square
    setFormData((prev) => ({
      ...prev,
      squareItemId: itemId,
      shopifyProductId: '',
      price: selectedItem?.price ? selectedItem.price.toString() : prev.price,
      stock: '',
    }));
    
    setSyncingItemDetails(true);
    
    try {
      const response = await apiClient.get<{ price: number | null; stock: number | null }>(`/business/square/items/${itemId}/details`);
      
      if (response.success && response.data) {
        // Update formData with synced values (price from API takes precedence, stock from API)
        setFormData((prev) => ({
          ...prev,
          squareItemId: itemId,
          price: response.data?.price ? response.data.price.toString() : prev.price,
          stock: response.data?.stock !== null && response.data?.stock !== undefined ? response.data.stock.toString() : '0',
        }));
      }
    } catch (err: any) {
      console.error('Failed to fetch item details:', err);
      setError('Failed to sync item details from Square');
      // Reset stock if sync fails
      setFormData((prev) => ({
        ...prev,
        stock: '',
      }));
    } finally {
      setSyncingItemDetails(false);
    }
  };

  const handleShopifyProductSelect = async (productId: string) => {
    const selected = shopifyItems.find((item) => item.id === productId);
    setFormData((prev) => ({
      ...prev,
      squareItemId: '', // clear Square when selecting Shopify
      shopifyProductId: productId,
      price: selected?.price ? selected.price.toString() : prev.price,
      stock: '',
    }));
    setSyncingItemDetails(true);
    try {
      const response = await apiClient.get<{ price: number | null; stock: number | null }>(`/business/shopify/items/${productId}/details`);
      if (response.success && response.data) {
        setFormData((prev) => ({
          ...prev,
          shopifyProductId: productId,
          price: response.data?.price != null ? String(response.data.price) : prev.price,
          stock: response.data?.stock != null && response.data?.stock !== undefined ? String(response.data.stock) : '0',
        }));
      }
    } catch (err) {
      console.error('Failed to fetch Shopify product details:', err);
      setError('Failed to sync item details from Shopify');
      setFormData((prev) => ({ ...prev, stock: '' }));
    } finally {
      setSyncingItemDetails(false);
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

    // Validation
    if (!formData.name.trim()) {
      setError('Product name is required');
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
    // Stock validation - only required if sync is NOT enabled
    if (!formData.syncFromEpos) {
    if (!formData.stock.trim() || parseInt(formData.stock) < 0) {
      setError('Valid stock quantity is required');
        return;
      }
    }
    
    // Validate EPOS: when sync is enabled, require Square item or Shopify product
    if (formData.syncFromEpos && !formData.squareItemId.trim() && !formData.shopifyProductId.trim()) {
      setError('Select a Square item or Shopify product when EPOS sync is enabled');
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

      // Process selected images
      if (selectedImages.length > 0) {
        for (const img of selectedImages) {
          if (img.type === 'url') {
            // Use URL directly
            images.push(img.uri);
          } else if (img.type === 'upload') {
            // Use base64 for uploaded images
            if (img.base64) {
              images.push(img.base64);
            }
          }
        }
      }

      // Also include imageUrl if provided (for backward compatibility)
      if (formData.imageUrl.trim() && !selectedImages.some(img => img.uri === formData.imageUrl.trim())) {
        images.push(formData.imageUrl.trim());
      }

      // If no images, use empty array
      if (images.length === 0) {
        images = [];
      }

      const url = isEditMode
        ? `/products/${product.id}`
        : '/products';
      const method = isEditMode ? 'PUT' : 'POST';

      const syncFromEpos = !!(formData.squareItemId.trim() || formData.shopifyProductId.trim());
      let response;
      if (method === 'POST') {
        response = await apiClient.post(url, {
          name: formData.name.trim(),
          description: formData.description.trim(),
          price: parseFloat(formData.price),
          stock: formData.syncFromEpos ? (parseInt(formData.stock) || 0) : parseInt(formData.stock),
          category: formData.category,
          images,
          syncFromEpos,
          squareItemId: formData.squareItemId.trim() || null,
          shopifyProductId: formData.shopifyProductId.trim() || null,
        });
      } else {
        response = await apiClient.put(url, {
          name: formData.name.trim(),
          description: formData.description.trim(),
          price: parseFloat(formData.price),
          stock: formData.syncFromEpos ? (parseInt(formData.stock) || 0) : parseInt(formData.stock),
          category: formData.category,
          images,
          syncFromEpos,
          squareItemId: formData.squareItemId.trim() || null,
          shopifyProductId: formData.shopifyProductId.trim() || null,
        });
      }

      if (response.success) {
        Alert.alert('Success', `Product ${isEditMode ? 'updated' : 'created'} successfully`);
        onSuccess();
        onClose();
        // Reset form
        setFormData({
          name: '',
          description: '',
          price: '',
          stock: '',
          category: '',
          imageUrl: '',
          syncFromEpos: false,
          squareItemId: '',
          shopifyProductId: '',
        });
        setSelectedImages([]);
        setImageMethod('upload');
      } else {
        setError(response.message || `Failed to ${isEditMode ? 'update' : 'create'} product`);
      }
    } catch (err: any) {
      setError(err.message || `Failed to ${isEditMode ? 'update' : 'create'} product`);
    } finally {
      setLoading(false);
      setUploadingImages(false);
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
                  {isEditMode ? 'Edit Product' : 'Create New Product'}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    setFormData({
                      name: '',
                      description: '',
                      price: '',
                      stock: '',
                      category: '',
                      imageUrl: '',
                      syncFromEpos: false,
                      squareItemId: '',
                      shopifyProductId: '',
                    });
                    setSelectedImages([]);
                    setImageMethod('upload');
                  }}
                >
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
                  <Text style={styles.label}>Product Name *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., Artisan Sourdough Loaf"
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
                    placeholder="Describe your product..."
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
                      Stock Quantity {!formData.syncFromEpos && '*'}
                    </Text>
                    <TextInput
                      style={styles.input}
                      placeholder={formData.syncFromEpos ? (formData.squareItemId ? 'Synced from Square' : formData.shopifyProductId ? 'Synced from Shopify' : 'Select item') : '0'}
                      placeholderTextColor={Colors.mutedForeground}
                      value={formData.stock}
                      onChangeText={(text) => setFormData({ ...formData, stock: text })}
                      keyboardType="numeric"
                      editable={!loading && !formData.syncFromEpos}
                    />
                    {formData.syncFromEpos && (formData.squareItemId || formData.shopifyProductId) && (
                      <Text style={styles.syncInfo}>
                        Stock synced from {formData.squareItemId ? 'Square' : 'Shopify'}
                      </Text>
                    )}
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

                {/* EPOS Sync Section (Square or Shopify) */}
                {(squareConnected || shopifyConnected) && (
                  <View style={styles.syncSection}>
                    <TouchableOpacity
                      style={styles.syncToggle}
                      onPress={() => {
                        if (!formData.syncFromEpos) {
                          if (squareConnected && squareItems.length === 0) fetchSquareItems();
                          if (shopifyConnected && shopifyItems.length === 0) fetchShopifyItems();
                        }
                        setFormData({
                          ...formData,
                          syncFromEpos: !formData.syncFromEpos,
                          squareItemId: !formData.syncFromEpos ? '' : formData.squareItemId,
                          shopifyProductId: !formData.syncFromEpos ? '' : formData.shopifyProductId,
                          stock: !formData.syncFromEpos ? formData.stock : '',
                        });
                      }}
                      disabled={loading || uploadingImages}
                    >
                      <View style={styles.checkboxContainer}>
                        <View
                          style={[
                            styles.checkbox,
                            formData.syncFromEpos && styles.checkboxChecked,
                          ]}
                        >
                          {formData.syncFromEpos && (
                            <Ionicons name="checkmark" size={16} color={Colors.primaryForeground} />
                          )}
                        </View>
                        <Text style={styles.syncLabel}>Sync stock from EPOS (Square or Shopify)</Text>
                      </View>
                    </TouchableOpacity>
                    <Text style={styles.syncHint}>
                      Link to a Square item or Shopify product for real-time stock sync
                    </Text>

                    {formData.syncFromEpos && squareConnected && (
                      <View style={styles.squareItemSection}>
                        <Text style={styles.label}>Square item (or use Shopify below)</Text>
                        {loadingSquareItems ? (
                          <View style={styles.loadingContainer}>
                            <ActivityIndicator size="small" color={Colors.primary} />
                            <Text style={styles.loadingText}>Loading items...</Text>
                          </View>
                        ) : (
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            style={styles.squareItemsScroll}
                          >
                            {squareItems.map((item) => (
                              <TouchableOpacity
                                key={item.id}
                                style={[
                                  styles.squareItemChip,
                                  formData.squareItemId === item.id && styles.squareItemChipActive,
                                ]}
                                onPress={() => handleSquareItemSelect(item.id)}
                                disabled={loading || uploadingImages || syncingItemDetails}
                              >
                                <Text
                                  style={[
                                    styles.squareItemChipText,
                                    formData.squareItemId === item.id && styles.squareItemChipTextActive,
                                  ]}
                                >
                                  {item.name} {item.price ? `(£${item.price.toFixed(2)})` : ''}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </ScrollView>
                        )}
                        {formData.squareItemId && !syncingItemDetails && (
                          <Text style={styles.syncInfo}>Stock and price will be synced from Square</Text>
                        )}
                        {!loadingSquareItems && squareItems.length === 0 && (
                          <Text style={styles.syncInfo}>No items found in your Square catalog</Text>
                        )}
                      </View>
                    )}

                    {formData.syncFromEpos && shopifyConnected && (
                      <View style={styles.squareItemSection}>
                        <Text style={styles.label}>Shopify product (or use Square above)</Text>
                        {loadingShopifyItems ? (
                          <View style={styles.loadingContainer}>
                            <ActivityIndicator size="small" color={Colors.primary} />
                            <Text style={styles.loadingText}>Loading products...</Text>
                          </View>
                        ) : (
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            style={styles.squareItemsScroll}
                          >
                            {shopifyItems.map((item) => (
                              <TouchableOpacity
                                key={item.id}
                                style={[
                                  styles.squareItemChip,
                                  formData.shopifyProductId === item.id && styles.squareItemChipActive,
                                ]}
                                onPress={() => handleShopifyProductSelect(item.id)}
                                disabled={loading || uploadingImages || syncingItemDetails}
                              >
                                <Text
                                  style={[
                                    styles.squareItemChipText,
                                    formData.shopifyProductId === item.id && styles.squareItemChipTextActive,
                                  ]}
                                >
                                  {item.name} {item.price ? `(£${item.price.toFixed(2)})` : ''}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </ScrollView>
                        )}
                        {syncingItemDetails && (
                          <View style={styles.syncingContainer}>
                            <ActivityIndicator size="small" color={Colors.primary} />
                            <Text style={styles.syncingText}>Syncing item details...</Text>
                          </View>
                        )}
                        {formData.shopifyProductId && !syncingItemDetails && (
                          <Text style={styles.syncInfo}>Stock and price will be synced from Shopify</Text>
                        )}
                        {!loadingShopifyItems && shopifyItems.length === 0 && (
                          <Text style={styles.syncInfo}>No products in your Shopify store</Text>
                        )}
                      </View>
                    )}
                  </View>
                )}

                {!squareConnected && !shopifyConnected && (
                  <View style={styles.squareAlert}>
                    <Text style={styles.squareAlertText}>
                      <Text style={styles.squareAlertBold}>EPOS sync:</Text> Connect Square or Shopify in{' '}
                      <Text
                        style={styles.squareSettingsLink}
                        onPress={() => {
                          onClose();
                          router.push('/business-tabs/settings');
                        }}
                      >
                        Settings
                      </Text>
                      {' '}to sync stock.
                    </Text>
                  </View>
                )}

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Product Image (Optional)</Text>
                  
                  {/* Method Selection */}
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

                  {/* Upload Method */}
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

                      {/* Image Previews */}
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

                  {/* URL Method */}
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

                      {/* URL Image Previews */}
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

                      {/* Legacy URL input (for backward compatibility) */}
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
                  onPress={() => {
                    onClose();
                    setFormData({
                      name: '',
                      description: '',
                      price: '',
                      stock: '',
                      category: '',
                      imageUrl: '',
                      syncFromEpos: false,
                      squareItemId: '',
                      shopifyProductId: '',
                    });
                    setSelectedImages([]);
                    setImageMethod('upload');
                  }}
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
                      {isEditMode ? 'Update Product' : 'Create Product'}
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
  syncSection: {
    marginBottom: Spacing.lg,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.input + '80',
  },
  syncToggle: {
    marginBottom: Spacing.sm,
  },
  checkboxContainer: {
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
  syncLabel: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  syncHint: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginLeft: 28,
    marginTop: Spacing.xs,
  },
  squareItemSection: {
    marginTop: Spacing.md,
    marginLeft: 28,
  },
  squareItemsScroll: {
    marginTop: Spacing.sm,
  },
  squareItemChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    marginRight: Spacing.sm,
  },
  squareItemChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  squareItemChipText: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
  },
  squareItemChipTextActive: {
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  loadingText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  syncingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  syncingText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  syncInfo: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
  },
  squareAlert: {
    marginBottom: Spacing.lg,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.input + '80',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  squareAlertText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  squareAlertBold: {
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  squareSettingsLink: {
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
    textDecorationLine: 'underline',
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

