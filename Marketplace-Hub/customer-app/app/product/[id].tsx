import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { useLocalSearchParams, useRouter, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { containsObjectionableContent } from '@/lib/contentModeration';
import { Product, Review } from '@/types/product';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { getOrCreateChatRoom } from '@/services/chatService';
import { initializeFirebaseAuth } from '@/lib/firebase';
import { BusinessMapView } from '@/components/BusinessMapView';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';

export default function ProductDetailScreen() {
  const rawParams = useLocalSearchParams<{ id?: string | string[] }>();
  // Normalize id: expo-router can return string | string[]; ensure we always use a single string for API calls
  const id = rawParams.id == null
    ? undefined
    : Array.isArray(rawParams.id)
      ? rawParams.id[0]
      : rawParams.id;

  const router = useRouter();
  const navigation = useNavigation();
  const { user, isAuthenticated } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [businessInfo, setBusinessInfo] = useState<{
    businessName?: string;
    city?: string;
    postcode?: string;
    businessAddress?: string;
    latitude?: number | null;
    longitude?: number | null;
  } | null>(null);
  const [loadingBusinessInfo, setLoadingBusinessInfo] = useState(false);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      setError('Product not found');
      return;
    }
    const fetchProduct = async () => {
      try {
        const response = await apiClient.get<Product>(`/products/${id}`);
        if (response.success && response.data) {
          setProduct(response.data);
          // Defer setOptions to avoid native crash when screen is still mounting
          const name = response.data.name || 'Product Details';
          setTimeout(() => {
            try {
              navigation.setOptions({ title: name });
            } catch (_) {
              // ignore if navigation no longer mounted
            }
          }, 0);
          if (response.data.businessId) {
            fetchBusinessInfo(response.data.businessId);
          }
        } else {
          setError(response.message || 'Failed to load product');
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id, navigation]);

  const fetchBusinessInfo = async (businessId: string) => {
    setLoadingBusinessInfo(true);
    try {
      const response = await apiClient.get<{
        business_name?: string;
        city?: string;
        postcode?: string;
        business_address?: string;
        latitude?: number | null;
        longitude?: number | null;
      }>(`/business/${businessId}/public`);
      if (response.success && response.data) {
        setBusinessInfo({
          businessName: response.data.business_name,
          city: response.data.city,
          postcode: response.data.postcode,
          businessAddress: response.data.business_address,
          latitude: response.data.latitude,
          longitude: response.data.longitude,
        });
      }
    } catch (err) {
      console.error('Failed to fetch business info:', err);
      // Don't show error to user, just log it
    } finally {
      setLoadingBusinessInfo(false);
    }
  };

  useEffect(() => {
    if (!id) {
      setReviewsLoading(false);
      return;
    }
    const fetchReviews = async () => {
      try {
        const response = await apiClient.get<Review[]>(`/products/${id}/reviews`);
        if (response.success && Array.isArray(response.data)) {
          setReviews(response.data);
        }
      } catch (err) {
        console.error('Failed to load reviews:', err);
      } finally {
        setReviewsLoading(false);
      }
    };
    fetchReviews();
  }, [id]);

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Please login to add items to cart', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => router.push('/auth/login') },
      ]);
      return;
    }

    // Only customers can add products to cart
    if (user?.role !== 'customer') {
      Alert.alert('Access Denied', 'Only customers can add products to cart. Please login as a customer.');
      return;
    }

    if (!product) return;

    setAddingToCart(true);
    try {
      const response = await apiClient.post('/cart', {
        productId: product.id,
        quantity,
      });

      if (response.success) {
        Alert.alert('Success', 'Product added to cart', [
          { text: 'Continue Shopping' },
          { text: 'View Cart', onPress: () => router.push('/tabs/cart') },
        ]);
      } else {
        Alert.alert('Error', response.message || 'Failed to add to cart');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to add to cart');
    } finally {
      setAddingToCart(false);
    }
  };

  const handleMessageSeller = async () => {
    if (!isAuthenticated || user?.role !== 'customer') {
      Alert.alert('Login Required', 'Please login as a customer to message the seller', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => router.push('/auth/login') },
      ]);
      return;
    }

    const businessId = product?.businessId;
    if (!businessId || !user) {
      Alert.alert('Error', 'Business information not available');
      return;
    }

    try {
      // Initialize Firebase auth
      await initializeFirebaseAuth();

      // Get business user ID
      const businessResponse = await apiClient.get<{
        userId: string;
        businessName: string;
      }>(`/business/${businessId}/user`);
      if (!businessResponse.success || !businessResponse.data) {
        throw new Error(businessResponse.message || 'Failed to get business information');
      }

      const businessUserId = businessResponse.data.userId;
      const businessName = businessResponse.data.businessName || 'Business';

      // Create or get chat room
      const roomId = await getOrCreateChatRoom(
        user.id,
        businessUserId,
        user.username || 'User',
        businessName,
        user.role,
        'business',
        'buyer-seller'
      );

      // Navigate to messages page with roomId
      router.push(`/messages?roomId=${roomId}`);
    } catch (err: any) {
      console.error('Failed to start chat:', err);
      Alert.alert(
        'Error',
        err.message || 'Failed to start chat with seller. Please ensure Firebase is properly configured.'
      );
    }
  };

  const handleSubmitReview = async () => {
    if (!isAuthenticated || user?.role !== 'customer') {
      Alert.alert('Error', 'You must be logged in as a customer to submit a review');
      return;
    }

    if (!id) return;

    if (reviewForm.rating < 1 || reviewForm.rating > 5) {
      Alert.alert('Error', 'Please select a rating between 1 and 5');
      return;
    }

    if (reviewForm.comment && containsObjectionableContent(reviewForm.comment)) {
      Alert.alert(
        'Content not allowed',
        'Your review comment appears to contain language that violates our content guidelines. Please edit it and try again.'
      );
      return;
    }

    setSubmittingReview(true);
    try {
      const response = await apiClient.post(`/products/${id}/reviews`, {
        rating: reviewForm.rating,
        comment: reviewForm.comment || null,
      });

      if (response.success) {
        // Reload product to get updated rating
        const productResponse = await apiClient.get<Product>(`/products/${id}`);
        if (productResponse.success && productResponse.data) {
          setProduct(productResponse.data);
        }
        
        // Reload reviews
        const reviewsResponse = await apiClient.get<Review[]>(`/products/${id}/reviews`);
        if (reviewsResponse.success && Array.isArray(reviewsResponse.data)) {
          setReviews(reviewsResponse.data);
        }
        setReviewModalOpen(false);
        setReviewForm({ rating: 5, comment: '' });
        Alert.alert('Success', 'Review submitted successfully');
      } else {
        Alert.alert('Error', response.message || 'Failed to submit review');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const renderStars = (rating: number) => {
    const r = Number(rating);
    const safeRating = Number.isFinite(r) ? r : 0;
    const fullStars = Math.floor(safeRating);
    const hasHalfStar = safeRating % 1 >= 0.5;
    return (
      <View style={styles.starsContainer}>
        {[...Array(5)].map((_, i) => {
          if (i < fullStars) {
            return <Ionicons key={i} name="star" size={16} color="#FFB800" />;
          } else if (i === fullStars && hasHalfStar) {
            return <Ionicons key={i} name="star-half" size={16} color="#FFB800" />;
          } else {
            return <Ionicons key={i} name="star-outline" size={16} color="#CCCCCC" />;
          }
        })}
        <Text style={styles.ratingText}>({safeRating.toFixed(1)})</Text>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (error || !product) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>{error || 'Product not found'}</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const imageUri = product.images?.[0] || product.image;
  const safePrice = Number(product.price);
  const priceDisplay = Number.isFinite(safePrice) ? safePrice : 0;

  return (
    <ScrollViewToTop style={styles.container}>
      {/* Product Image */}
      <Image
        source={{ uri: (typeof imageUri === 'string' && imageUri) ? imageUri : 'https://via.placeholder.com/400' }}
        style={styles.mainImage}
      />

      {/* Product Info */}
      <View style={styles.content}>
        <Text style={styles.category}>{product.category ?? ''}</Text>
        <Text style={styles.productName}>{product.name ?? ''}</Text>
        
        {(product.averageRating != null && product.averageRating > 0) ? (
          <View style={styles.ratingSection}>
            {renderStars(product.averageRating)}
            <Text style={styles.reviewCount}>
              {product.reviewCount || 0} review{(product.reviewCount || 0) !== 1 ? 's' : ''}
            </Text>
          </View>
        ) : null}

        <Text style={styles.price}>£{priceDisplay.toFixed(2)}</Text>
        
        {product.description ? (
          <Text style={styles.description}>{product.description}</Text>
        ) : null}

        <Text style={styles.stock}>
          Stock: {product.stock && product.stock > 0 ? product.stock : 'Out of stock'}
        </Text>

        {/* Quantity Selector */}
        <View style={styles.quantitySection}>
          <Text style={styles.quantityLabel}>Quantity:</Text>
          <View style={styles.quantityControls}>
            <TouchableOpacity
              style={styles.quantityButton}
              onPress={() => setQuantity(Math.max(1, quantity - 1))}
            >
              <Ionicons name="remove" size={20} color={Colors.foreground} />
            </TouchableOpacity>
            <Text style={styles.quantityValue}>{quantity}</Text>
            <TouchableOpacity
              style={styles.quantityButton}
              onPress={() => setQuantity(Math.min(product.stock || 1, quantity + 1))}
            >
              <Ionicons name="add" size={20} color={Colors.foreground} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtonsContainer}>
          {isAuthenticated && user?.role === 'customer' ? (
        <TouchableOpacity
          style={[styles.addToCartButton, (!product.stock || product.stock === 0) && styles.addToCartButtonDisabled]}
          onPress={handleAddToCart}
          disabled={addingToCart || !product.stock || product.stock === 0}
        >
          {addingToCart ? (
            <ActivityIndicator color={Colors.primaryForeground} />
          ) : (
            <Text style={styles.addToCartText}>
              {!product.stock || product.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
            </Text>
          )}
        </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.addToCartButton, styles.addToCartButtonDisabled]}
              disabled={true}
              onPress={() => {
                if (!isAuthenticated) {
                  Alert.alert('Login Required', 'Please login as a customer to add items to cart', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Login', onPress: () => router.push('/auth/login') },
                  ]);
                }
              }}
            >
              <Text style={styles.addToCartText}>
                {!isAuthenticated ? 'Login to Add to Cart' : 'Add to Cart'}
              </Text>
            </TouchableOpacity>
          )}
          
          <TouchableOpacity
            style={[styles.messageSellerButton, (!isAuthenticated || user?.role !== 'customer') && styles.messageSellerButtonDisabled]}
            onPress={handleMessageSeller}
            disabled={!isAuthenticated || user?.role !== 'customer'}
          >
            <Ionicons 
              name="chatbubble-outline" 
              size={20} 
              color={(!isAuthenticated || user?.role !== 'customer') ? Colors.mutedForeground : Colors.primaryForeground} 
            />
            <Text style={[styles.messageSellerText, (!isAuthenticated || user?.role !== 'customer') && styles.messageSellerTextDisabled]}>
              Message Seller
            </Text>
          </TouchableOpacity>
        </View>

        {/* Seller Info */}
        <View style={styles.sellerSection}>
          <Text style={styles.sellerTitle}>Seller Info</Text>
          {loadingBusinessInfo ? (
            <ActivityIndicator size="small" color={Colors.primary} style={styles.businessInfoLoading} />
          ) : businessInfo?.businessName ? (
            <>
              <Text style={styles.sellerBusinessName}>{businessInfo.businessName}</Text>
              <View style={styles.sellerInfoContainer}>
              {businessInfo.businessAddress ? (
                <Text style={styles.sellerText}>{businessInfo.businessAddress}</Text>
              ) : null}
              {(businessInfo.city || businessInfo.postcode) ? (
                <Text style={styles.sellerText}>
                  {[businessInfo.city, businessInfo.postcode].filter(Boolean).join(', ')}
                </Text>
              ) : null}
              </View>
              {(() => {
                const lat = product?.business_latitude ?? businessInfo?.latitude;
                const lon = product?.business_longitude ?? businessInfo?.longitude;
                if (lat == null || lon == null || isNaN(lat) || isNaN(lon)) return null;
                return (
                  <BusinessMapView
                    latitude={lat}
                    longitude={lon}
                    title={businessInfo?.businessName}
                    height={160}
                  />
                );
              })()}
              {(product.businessId && user?.role !== 'business') ? (
                <TouchableOpacity
                  style={styles.viewProfileButton}
                  onPress={() => router.push(`/business/${product.businessId}`)}
                >
                  <Ionicons name="storefront-outline" size={18} color={Colors.primary} />
                  <Text style={styles.viewProfileButtonText}>View Business Profile</Text>
                </TouchableOpacity>
              ) : null}
            </>
          ) : (
            <>
              <Text style={styles.sellerText}>
                Business ID: {product.businessId || product.business}
                {product.businessCity ? ` • ${product.businessCity}` : ''}
              </Text>
              {(product.businessId && user?.role !== 'business') ? (
                <TouchableOpacity
                  style={styles.viewProfileButton}
                  onPress={() => router.push(`/business/${product.businessId}`)}
                >
                  <Ionicons name="storefront-outline" size={18} color={Colors.primary} />
                  <Text style={styles.viewProfileButtonText}>View Business Profile</Text>
                </TouchableOpacity>
              ) : null}
            </>
          )}
        </View>

        {/* Reviews Section */}
        <View style={styles.reviewsSection}>
          <View style={styles.reviewsHeader}>
            <Text style={styles.reviewsTitle}>Reviews</Text>
            {isAuthenticated && user?.role === 'customer' && (
              <TouchableOpacity
                style={styles.writeReviewButton}
                onPress={() => setReviewModalOpen(true)}
              >
                <Text style={styles.writeReviewText}>Write a Review</Text>
              </TouchableOpacity>
            )}
          </View>

          {reviewsLoading ? (
            <View style={styles.reviewsLoadingContainer}>
            <ActivityIndicator size="small" color={Colors.primary} />
            </View>
          ) : reviews.length > 0 ? (
            reviews.map((review, index) => (
              <View key={review?.id ?? `review-${index}`} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <View style={styles.reviewUserInfo}>
                  <Text style={styles.reviewUsername}>{(review as any).username ?? 'User'}</Text>
                    <Text style={styles.reviewDate}>
                      {review?.created_at
                        ? new Date(review.created_at).toLocaleDateString('en-GB', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          })
                        : ''}
                    </Text>
                  </View>
                  {renderStars(review?.rating ?? 0)}
                </View>
                {review?.comment ? (
                  <Text style={styles.reviewComment}>{review.comment}</Text>
                ) : null}
              </View>
            ))
          ) : (
            <View style={styles.noReviewsContainer}>
              <Text style={styles.noReviews}>No reviews yet. Be the first to review this product!</Text>
            </View>
          )}
        </View>
      </View>

      {/* Review Modal */}
      <Modal
        visible={reviewModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setReviewModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Write a Review</Text>
            
            <Text style={styles.modalLabel}>Rating</Text>
            <View style={styles.ratingButtons}>
              {[1, 2, 3, 4, 5].map((rating) => (
                <TouchableOpacity
                  key={rating}
                  onPress={() => setReviewForm({ ...reviewForm, rating })}
                  style={[
                    styles.ratingButton,
                    reviewForm.rating >= rating && styles.ratingButtonActive,
                  ]}
                >
                  <Ionicons
                    name={reviewForm.rating >= rating ? 'star' : 'star-outline'}
                    size={24}
                    color={reviewForm.rating >= rating ? '#FFB800' : '#CCCCCC'}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>Comment (optional)</Text>
            <TextInput
              style={styles.modalTextInput}
              placeholder="Share your thoughts..."
              placeholderTextColor={Colors.mutedForeground}
              value={reviewForm.comment}
              onChangeText={(text) => setReviewForm({ ...reviewForm, comment: text })}
              multiline
              numberOfLines={4}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setReviewModalOpen(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSubmitButton}
                onPress={handleSubmitReview}
                disabled={submittingReview}
              >
                {submittingReview ? (
                  <ActivityIndicator color={Colors.primaryForeground} />
                ) : (
                  <Text style={styles.modalSubmitText}>Submit Review</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollViewToTop>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.background,
  },
  errorText: {
    fontSize: Typography.sizes.base,
    color: Colors.destructive,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  backButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  backButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  mainImage: {
    width: '100%',
    height: 400,
    backgroundColor: Colors.muted,
  },
  content: {
    padding: Spacing.md,
  },
  category: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xs,
  },
  productName: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
  },
  ratingSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  starsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  ratingText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginLeft: Spacing.xs,
  },
  reviewCount: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  price: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
    marginBottom: Spacing.md,
  },
  description: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    lineHeight: 24,
    marginBottom: Spacing.md,
  },
  stock: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.lg,
  },
  quantitySection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  quantityLabel: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    marginRight: Spacing.md,
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
  },
  quantityButton: {
    padding: Spacing.sm,
  },
  quantityValue: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    paddingHorizontal: Spacing.md,
    minWidth: 40,
    textAlign: 'center',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  addToCartButton: {
    flex: 1,
    backgroundColor: Colors.primaryForeground,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addToCartButtonDisabled: {
    backgroundColor: Colors.muted,
    opacity: 0.6,
  },
  addToCartText: {
    color: Colors.primary,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  messageSellerButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  messageSellerButtonDisabled: {
    backgroundColor: Colors.muted,
    opacity: 0.6,
  },
  messageSellerText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  messageSellerTextDisabled: {
    color: Colors.mutedForeground,
  },
  sellerSection: {
    padding: Spacing.md,
    backgroundColor: Colors.primary + '20',
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.lg,
  },
  sellerTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
  },
  sellerInfoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  businessInfoLoading: {
    marginVertical: Spacing.sm,
  },
  sellerBusinessName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  sellerText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
  },
  viewProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  viewProfileButtonText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
  },
  reviewsSection: {
    marginTop: Spacing.lg,
  },
  reviewsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  reviewsTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  writeReviewButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  writeReviewText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
  reviewCard: {
    backgroundColor: Colors.card,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  reviewsLoadingContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  reviewUserInfo: {
    flex: 1,
  },
  reviewUsername: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  reviewComment: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    lineHeight: 20,
    marginTop: Spacing.sm,
  },
  reviewDate: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  noReviewsContainer: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.xl,
    alignItems: 'center',
  },
  noReviews: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  modalContent: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  modalLabel: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
  },
  ratingButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.lg,
  },
  ratingButton: {
    padding: Spacing.sm,
  },
  ratingButtonActive: {
    // Active state handled by icon color
  },
  modalTextInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    minHeight: 100,
    textAlignVertical: 'top',
    marginBottom: Spacing.lg,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  modalSubmitButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  modalSubmitText: {
    fontSize: Typography.sizes.base,
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
});

