import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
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
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { BusinessMapView } from '@/components/BusinessMapView';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';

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
  business_id: string; // Formerly retailer_id
  business_name?: string; // Formerly retailer_name
  retailer_id?: string; // Legacy support
  retailer_name?: string; // Legacy support
  business_address?: string | null;
  city?: string | null;
  postcode?: string | null;
  business_latitude?: number | null;
  business_longitude?: number | null;
  reviewCount?: number;
  averageRating?: number;
}

interface Review {
  id: string;
  service_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
  username: string;
  email: string;
}

export default function ServiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const { user, isAuthenticated } = useAuth();
  const [service, setService] = useState<Service | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [selectedImage, setSelectedImage] = useState(0);

  useEffect(() => {
    if (!id) return;
    fetchService();
    fetchReviews();
  }, [id]);

  const fetchService = async () => {
    try {
      const response = await apiClient.get<Service>(`/services/${id}`);
      if (response.success && response.data) {
        setService(response.data);
      } else {
        throw new Error(response.message || 'Failed to load service');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchReviews = async () => {
    try {
      const response = await apiClient.get<Review[]>(`/services/${id}/reviews`);
      if (response.success && Array.isArray(response.data)) {
        setReviews(response.data);
      }
    } catch (err) {
      console.error('Failed to load reviews:', err);
    } finally {
      setReviewsLoading(false);
    }
  };

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      router.push('/auth/login');
      return;
    }
    setAddingToCart(true);
    try {
      const response = await apiClient.post(`/cart/services/${id}`, { quantity: 1 });
      if (response.success) {
        Alert.alert(
          'Added to Cart',
          `${service?.name} was added to your cart. You'll select a booking time at checkout.`,
          [{ text: 'OK', onPress: () => router.push('/tabs/cart') }]
        );
      } else {
        throw new Error(response.message || 'Failed to add to cart');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to add to cart');
    } finally {
      setAddingToCart(false);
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
      const response = await apiClient.post(`/services/${id}/reviews`, {
        rating: reviewForm.rating,
        comment: reviewForm.comment || null,
      });

      if (response.success) {
        // Reload service to get updated rating
        const serviceResponse = await apiClient.get<Service>(`/services/${id}`);
        if (serviceResponse.success && serviceResponse.data) {
          setService(serviceResponse.data);
        }
        
        // Reload reviews
        await fetchReviews();
        setReviewModalOpen(false);
        setReviewForm({ rating: 5, comment: '' });
        Alert.alert('Success', 'Review submitted successfully');
      } else {
        throw new Error(response.message || 'Failed to submit review');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const renderStars = (rating: number) => {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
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
        <Text style={styles.ratingText}>({Number(rating).toFixed(1)})</Text>
      </View>
    );
  };

  const getLocationTypeLabel = (type: string) => {
    switch (type) {
      case 'onsite':
        return 'At Business Location';
      case 'customer_address':
        return 'At Your Address';
      case 'online':
        return 'Online';
      default:
        return type;
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (error || !service) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>{error || 'Service not found'}</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <>
      <ScrollViewToTop style={styles.container}>
        <Image
          source={{ uri: service.images?.[selectedImage] || service.images?.[0] || 'https://via.placeholder.com/400' }}
          style={styles.mainImage}
        />

        {service.images && service.images.length > 1 && (
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            style={styles.imageThumbnails}
            contentContainerStyle={styles.imageThumbnailsContent}
          >
            {service.images.map((img, idx) => (
              <TouchableOpacity
                key={idx}
                onPress={() => setSelectedImage(idx)}
                style={[
                  styles.thumbnail,
                  selectedImage === idx && styles.thumbnailSelected
                ]}
              >
                <Image source={{ uri: img }} style={styles.thumbnailImage} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <View style={styles.content}>
          <Text style={styles.category}>{service.category}</Text>
          <Text style={styles.serviceName}>{service.name}</Text>
          
          {service.averageRating && service.averageRating > 0 && (
            <View style={styles.ratingSection}>
              {renderStars(service.averageRating)}
              <Text style={styles.reviewCount}>
                {service.reviewCount || 0} review{(service.reviewCount || 0) !== 1 ? 's' : ''}
              </Text>
            </View>
          )}
          
          <Text style={styles.price}>£{Number(service.price).toFixed(2)}</Text>

        {service.description && (
          <Text style={styles.description}>{service.description}</Text>
        )}

        <View style={styles.infoSection}>
          <View style={styles.infoRow}>
            <Ionicons name="time-outline" size={20} color={Colors.mutedForeground} />
            <Text style={styles.infoText}>Duration: {service.duration_minutes} minutes</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={20} color={Colors.mutedForeground} />
            <Text style={styles.infoText}>{getLocationTypeLabel(service.location_type)}</Text>
          </View>
          {service.max_participants > 1 && (
            <View style={styles.infoRow}>
              <Ionicons name="people-outline" size={20} color={Colors.mutedForeground} />
              <Text style={styles.infoText}>Max Participants: {service.max_participants}</Text>
            </View>
          )}
          {service.requires_staff && (
            <View style={styles.infoRow}>
              <Ionicons name="person-outline" size={20} color={Colors.mutedForeground} />
              <Text style={styles.infoText}>Requires Staff: Yes</Text>
            </View>
          )}
        </View>

        <View style={styles.actionButtonsContainer}>
          <TouchableOpacity
            style={[styles.addToCartButton, addingToCart && styles.addToCartButtonDisabled]}
            onPress={handleAddToCart}
            disabled={addingToCart || !isAuthenticated}
          >
            {addingToCart ? (
              <ActivityIndicator color={Colors.primaryForeground} />
            ) : (
              <>
                <Ionicons name="calendar" size={20} color={Colors.primaryForeground} />
                <Text style={styles.addToCartButtonText}>Book Now</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.businessSection}>
          <Text style={styles.businessLabel}>Service Provider</Text>
          <Text style={styles.businessName}>
            {service.business_name || service.retailer_name || `Business ID: ${service.business_id || service.retailer_id}`}
          </Text>
          {service.business_latitude != null && service.business_longitude != null && !isNaN(service.business_latitude) && !isNaN(service.business_longitude) && (
            <BusinessMapView
              latitude={service.business_latitude}
              longitude={service.business_longitude}
              title={service.business_name || service.retailer_name}
              height={160}
            />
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
                <Ionicons name="create-outline" size={20} color={Colors.primary} />
                <Text style={styles.writeReviewButtonText}>Write Review</Text>
              </TouchableOpacity>
            )}
          </View>

          {reviewsLoading ? (
            <View style={styles.reviewsLoading}>
              <ActivityIndicator size="small" color={Colors.primary} />
            </View>
          ) : reviews.length === 0 ? (
            <View style={styles.noReviews}>
              <Text style={styles.noReviewsText}>
                No reviews yet. Be the first to review this service!
              </Text>
            </View>
          ) : (
            <View style={styles.reviewsList}>
              {reviews.map((review) => (
                <View key={review.id} style={styles.reviewCard}>
                  <View style={styles.reviewHeader}>
                    <View>
                      <Text style={styles.reviewUsername}>{review.username}</Text>
                      <Text style={styles.reviewDate}>
                        {new Date(review.created_at).toLocaleDateString('en-GB', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </Text>
                    </View>
                    {renderStars(review.rating)}
                  </View>
                  {review.comment && (
                    <Text style={styles.reviewComment}>{review.comment}</Text>
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    </ScrollViewToTop>

    {/* Review Modal */}
    <Modal
      visible={reviewModalOpen}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setReviewModalOpen(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Write a Review</Text>
            <TouchableOpacity onPress={() => setReviewModalOpen(false)}>
              <Ionicons name="close" size={24} color={Colors.foreground} />
            </TouchableOpacity>
          </View>

          <View style={styles.modalBody}>
            <Text style={styles.modalLabel}>Rating</Text>
            <View style={styles.ratingButtons}>
              {[1, 2, 3, 4, 5].map((rating) => (
                <TouchableOpacity
                  key={rating}
                  onPress={() => setReviewForm({ ...reviewForm, rating })}
                  style={styles.ratingButton}
                >
                  <Ionicons
                    name={reviewForm.rating >= rating ? 'star' : 'star-outline'}
                    size={32}
                    color={reviewForm.rating >= rating ? '#FFB800' : '#CCCCCC'}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>Comment (optional)</Text>
            <TextInput
              style={styles.commentInput}
              multiline
              numberOfLines={4}
              placeholder="Share your thoughts..."
              value={reviewForm.comment}
              onChangeText={(text) => setReviewForm({ ...reviewForm, comment: text })}
              placeholderTextColor={Colors.mutedForeground}
            />

            <TouchableOpacity
              style={[styles.submitButton, submittingReview && styles.submitButtonDisabled]}
              onPress={handleSubmitReview}
              disabled={submittingReview}
            >
              {submittingReview ? (
                <ActivityIndicator color={Colors.primaryForeground} />
              ) : (
                <Text style={styles.submitButtonText}>Submit Review</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
    </>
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
  serviceName: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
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
  infoSection: {
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  infoText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  actionButtonsContainer: {
    marginBottom: Spacing.lg,
  },
  addToCartButton: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  addToCartButtonDisabled: {
    opacity: 0.6,
  },
  addToCartButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  businessSection: {
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  businessLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xs,
  },
  businessName: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  imageThumbnails: {
    marginVertical: Spacing.sm,
  },
  imageThumbnailsContent: {
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  thumbnail: {
    width: 80,
    height: 80,
    borderRadius: BorderRadius.sm,
    borderWidth: 2,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  thumbnailSelected: {
    borderColor: Colors.primary,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  ratingSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  starsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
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
  reviewsSection: {
    marginTop: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  reviewsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  reviewsTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  writeReviewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.muted,
  },
  writeReviewButtonText: {
    fontSize: Typography.sizes.base,
    color: Colors.primary,
    fontWeight: Typography.weights.medium,
  },
  reviewsLoading: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  noReviews: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  noReviewsText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    textAlign: 'center',
  },
  reviewsList: {
    gap: Spacing.md,
  },
  reviewCard: {
    backgroundColor: Colors.muted,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  reviewUsername: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  reviewDate: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
  },
  reviewComment: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    padding: Spacing.lg,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  modalBody: {
    gap: Spacing.md,
  },
  modalLabel: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
  },
  ratingButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  ratingButton: {
    padding: Spacing.xs,
  },
  commentInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    backgroundColor: Colors.muted,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  submitButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.primaryForeground,
  },
});

