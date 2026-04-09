import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

interface BusinessPost {
  id: string;
  content: string;
  images: string[];
  created_at: string;
}

interface SelectedImage {
  uri: string;
  type: 'upload' | 'url';
  base64?: string;
}

export default function BusinessPostsScreen() {
  const router = useRouter();
  const { isBusiness } = useAuth();
  const [posts, setPosts] = useState<BusinessPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [formData, setFormData] = useState({
    content: '',
    imageUrl: '',
  });
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [imageMethod, setImageMethod] = useState<'upload' | 'url'>('upload');

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login');
      return;
    }
    fetchPosts();
  }, [isBusiness]);

  const fetchPosts = async () => {
    try {
      const response = await apiClient.get<BusinessPost[]>('/business/posts');
      if (response.success && Array.isArray(response.data)) {
        setPosts(response.data);
      } else {
        setError(response.message || 'Failed to load posts');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchPosts();
  };

  // Request permissions for image picker
  useEffect(() => {
    (async () => {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(
            'Permission Required',
            'Sorry, we need camera roll permissions to upload images!'
          );
        }
      }
    })();
  }, []);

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
          onPress: (url: any) => {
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

  const uploadImageToServer = async (imageUri: string): Promise<string | null> => {
    try {
      // Convert image to FormData
      const formData = new FormData();
      const filename = imageUri.split('/').pop() || 'image.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';

      formData.append('image', {
        uri: imageUri,
        type,
        name: filename,
      } as any);

      const response = await apiClient.postFormData<{ url: string }>('/upload/image', formData);
      
      if (response.success && response.data) {
        // Return full URL
        const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';
        return `${API_BASE_URL}${response.data.url}`;
      }
      return null;
    } catch (error: any) {
      console.error('Failed to upload image:', error);
      return null;
    }
  };

  const handleSubmit = async () => {
    if (!formData.content.trim()) {
      Alert.alert('Error', 'Please enter post content');
      return;
    }

    setSubmitting(true);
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
            // Try to upload to server first, fallback to base64
            if (img.base64) {
              // For now, use base64 (you can switch to server upload if preferred)
              images.push(img.base64);
              
              // Alternative: Upload to server
              // const uploadedUrl = await uploadImageToServer(img.uri);
              // if (uploadedUrl) {
              //   images.push(uploadedUrl);
              // } else {
              //   // Fallback to base64 if upload fails
              //   if (img.base64) images.push(img.base64);
              // }
            }
          }
        }
      }

      // Also include imageUrl if provided (for backward compatibility)
      if (formData.imageUrl.trim()) {
        images.push(formData.imageUrl.trim());
      }

      const response = await apiClient.post('/business/posts', {
        content: formData.content.trim(),
        images,
      });

      if (response.success) {
        Alert.alert('Success', 'Post created successfully');
        setCreateModalOpen(false);
        setFormData({ content: '', imageUrl: '' });
        setSelectedImages([]);
        setImageMethod('upload');
        fetchPosts();
      } else {
        Alert.alert('Error', response.message || 'Failed to create post');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to create post');
    } finally {
      setSubmitting(false);
      setUploadingImages(false);
    }
  };

  const handleDelete = async (postId: string) => {
    Alert.alert(
      'Delete Post',
      'Are you sure you want to delete this post?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await apiClient.delete(`/business/posts/${postId}`);
              if (response.success) {
                Alert.alert('Success', 'Post deleted successfully');
                fetchPosts();
              } else {
                Alert.alert('Error', response.message || 'Failed to delete post');
              }
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to delete post');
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
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Posts</Text>
        <Text style={styles.subtitle}>Share updates with your customers</Text>
        <TouchableOpacity
          style={styles.createButton}
          onPress={() => setCreateModalOpen(true)}
        >
          <Ionicons name="add" size={20} color={Colors.primaryForeground} />
          <Text style={styles.createButtonText}>Create Post</Text>
        </TouchableOpacity>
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
        {posts.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="images-outline" size={64} color={Colors.mutedForeground} />
            <Text style={styles.emptyTitle}>No posts yet</Text>
            <Text style={styles.emptyText}>Create your first post to engage with customers</Text>
          </View>
        ) : (
          posts.map((post) => (
            <View key={post.id} style={styles.postCard}>
              <View style={styles.postHeader}>
                <Text style={styles.postDate}>
                  {new Date(post.created_at).toLocaleDateString()} at {new Date(post.created_at).toLocaleTimeString()}
                </Text>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => handleDelete(post.id)}
                >
                  <Ionicons name="trash" size={18} color={Colors.destructive} />
                </TouchableOpacity>
              </View>
              <Text style={styles.postContent}>{post.content}</Text>
              {post.images && post.images.length > 0 && (
                <View style={styles.postImages}>
                  {post.images.map((image, index) => (
                    <Image
                      key={index}
                      source={{ uri: image }}
                      style={styles.postImage}
                    />
                  ))}
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>

      {/* Create Post Modal */}
      <Modal
        visible={createModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setCreateModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Post</Text>
              <TouchableOpacity
                onPress={() => {
                  setCreateModalOpen(false);
                  setFormData({ content: '', imageUrl: '' });
                  setSelectedImages([]);
                  setImageMethod('upload');
                }}
              >
                <Ionicons name="close" size={24} color={Colors.foreground} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Content *</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="What's on your mind?"
                  placeholderTextColor={Colors.mutedForeground}
                  value={formData.content}
                  onChangeText={(text) => setFormData({ ...formData, content: text })}
                  multiline
                  numberOfLines={6}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Images (optional)</Text>
                
                {/* Method Selection */}
                <View style={styles.methodSelector}>
                  <TouchableOpacity
                    style={[
                      styles.methodButton,
                      imageMethod === 'upload' && styles.methodButtonActive,
                    ]}
                    onPress={() => setImageMethod('upload')}
                    disabled={submitting}
                  >
                    <Ionicons
                      name="camera-outline"
                      size={16}
                      color={imageMethod === 'upload' ? Colors.primaryForeground : Colors.foreground}
                    />
                    <Text
                      style={[
                        styles.methodButtonText,
                        imageMethod === 'upload' && styles.methodButtonTextActive,
                      ]}
                    >
                      Upload
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.methodButton,
                      imageMethod === 'url' && styles.methodButtonActive,
                    ]}
                    onPress={() => setImageMethod('url')}
                    disabled={submitting}
                  >
                    <Ionicons
                      name="link-outline"
                      size={16}
                      color={imageMethod === 'url' ? Colors.primaryForeground : Colors.foreground}
                    />
                    <Text
                      style={[
                        styles.methodButtonText,
                        imageMethod === 'url' && styles.methodButtonTextActive,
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
                      disabled={submitting || uploadingImages}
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
                              disabled={submitting}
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
                      disabled={submitting}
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
                              disabled={submitting}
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
                    />
                  </View>
                )}
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setCreateModalOpen(false);
                  setFormData({ content: '', imageUrl: '' });
                  setSelectedImages([]);
                  setImageMethod('upload');
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                onPress={handleSubmit}
                disabled={submitting || uploadingImages}
              >
                {submitting || uploadingImages ? (
                  <ActivityIndicator color={Colors.primaryForeground} />
                ) : (
                  <Text style={styles.submitButtonText}>Post</Text>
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
    marginBottom: Spacing.md,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  createButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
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
  emptyContainer: {
    padding: Spacing.xxl,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  emptyText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    textAlign: 'center',
  },
  postCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    margin: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  postDate: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  deleteButton: {
    padding: Spacing.xs,
  },
  postContent: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    marginBottom: Spacing.md,
    lineHeight: 20,
  },
  postImages: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  postImage: {
    width: 100,
    height: 100,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.muted,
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
    maxHeight: 400,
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
    minHeight: 120,
    textAlignVertical: 'top',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingBottom: Spacing.md,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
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
    paddingVertical: Spacing.sm,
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
  methodSelector: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  methodButton: {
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
    backgroundColor: Colors.background,
  },
  methodButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  methodButtonText: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
    fontWeight: Typography.weights.medium,
  },
  methodButtonTextActive: {
    color: Colors.primaryForeground,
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
    backgroundColor: Colors.background,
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
    backgroundColor: Colors.background,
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
});

