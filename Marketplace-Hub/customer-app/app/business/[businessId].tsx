import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';
import { apiClient } from '@/lib/api';
import { Product } from '@/types/product';
import { BusinessMapView } from '@/components/BusinessMapView';

interface BusinessProfile {
  id: string;
  business_name: string;
  primary_category_name?: string;
  business_address?: string;
  postcode?: string;
  city?: string;
  phone?: string;
  latitude?: number | null;
  longitude?: number | null;
  banner_image?: string;
  follower_count: number;
  isFollowing?: boolean;
}

interface BusinessPost {
  id: string;
  content: string;
  images: string[];
  created_at: string;
}

export default function BusinessProfileScreen() {
  const { retailerId, businessId } = useLocalSearchParams<{ retailerId?: string; businessId?: string }>();
  const id = businessId || retailerId; // Support both for backward compatibility
  const router = useRouter();
  const navigation = useNavigation();
  const { user, isAuthenticated } = useAuth();
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [posts, setPosts] = useState<BusinessPost[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [following, setFollowing] = useState(false);
  const [togglingFollow, setTogglingFollow] = useState(false);

  useEffect(() => {
    if (id) {
      fetchBusinessProfile();
      fetchPosts();
      fetchProducts();
    }
  }, [id]);

  const fetchBusinessProfile = async () => {
    if (!id) return;
    try {
      const response = await apiClient.get<BusinessProfile>(`/business/${id}/public`);
      if (response.success && response.data) {
        setBusiness(response.data);
        setFollowing(response.data.isFollowing || false);
        // Update navigation title with business name
        navigation.setOptions({
          title: response.data.business_name || 'Business Profile',
        });
      }
    } catch (err) {
      console.error('Failed to fetch business profile:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchPosts = async () => {
    if (!id) return;
    try {
      const response = await apiClient.get<BusinessPost[]>(`/business/${id}/posts`);
      if (response.success && Array.isArray(response.data)) {
        setPosts(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch business posts:', err);
    }
  };

  const fetchProducts = async () => {
    if (!id) return;
    try {
      const response = await apiClient.get<any>(`/products?businessId=${id}&isApproved=true`);
      if (response.success) {
        let products: any[] = [];
        if (Array.isArray(response.data)) {
          products = response.data;
        } else if (response.data && typeof response.data === 'object' && 'products' in response.data && Array.isArray(response.data.products)) {
          products = response.data.products;
        }
        
        setProducts(
          products.map((p: any) => ({
            id: p.id,
            name: p.name,
            price: parseFloat(p.price) || 0,
            business: p.business_name || p.retailer_name || business?.business_name || 'Business',
            image: p.images?.[0] || 'https://via.placeholder.com/300',
            category: p.category,
            rating: p.averageRating || 0,
            reviews: p.reviewCount || 0,
            pickupTime: '30 mins',
            businessPostcode: p.postcode,
            businessCity: p.city,
          }))
        );
      }
    } catch (err) {
      console.error('Failed to fetch business products:', err);
    }
  };

  const handleFollow = async () => {
    if (!isAuthenticated || !id) {
      Alert.alert('Login required', 'Please login to follow businesses');
      return;
    }

    setTogglingFollow(true);
    try {
      let response;
      if (following) {
        response = await apiClient.delete(`/business/${id}/follow`);
      } else {
        response = await apiClient.post(`/business/${id}/follow`, {});
      }

      if (response.success) {
        setFollowing(!following);
        if (business) {
          setBusiness({
            ...business,
            follower_count: following
              ? (business.follower_count || 0) - 1
              : (business.follower_count || 0) + 1,
          });
        }
        Alert.alert(
          following ? 'Unfollowed' : 'Following',
          following
            ? "You've unfollowed this business"
            : "You're now following this business"
        );
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to toggle follow');
    } finally {
      setTogglingFollow(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    if (id) {
      fetchBusinessProfile();
      fetchPosts();
      fetchProducts();
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!business || !id) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="storefront-outline" size={64} color={Colors.mutedForeground} />
        <Text style={styles.emptyTitle}>Business not found</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollViewToTop
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Banner */}
      <View style={styles.bannerContainer}>
        {business.banner_image ? (
          <Image
            source={{ uri: business.banner_image }}
            style={styles.bannerImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.bannerPlaceholder}>
            <Ionicons name="storefront" size={64} color={Colors.mutedForeground} />
          </View>
        )}
      </View>

      {/* Business Info Card */}
      <View style={styles.businessInfoCard}>
        <View style={styles.businessInfoHeader}>
          <View style={styles.businessInfoContent}>
            <Text style={styles.businessName}>{business.business_name}</Text>
            {business.primary_category_name && (
              <View style={styles.businessTypeBadge}>
                <Text style={styles.businessTypeText}>{business.primary_category_name}</Text>
              </View>
            )}
            <View style={styles.businessDetails}>
              {(business.city || business.postcode) && (
                <View style={styles.businessDetailItem}>
                  <Ionicons name="location" size={14} color={Colors.mutedForeground} />
                  <Text style={styles.businessDetailText}>
                    {business.city}
                    {business.postcode && `, ${business.postcode}`}
                  </Text>
                </View>
              )}
              {business.phone && (
                <View style={styles.businessDetailItem}>
                  <Ionicons name="call" size={14} color={Colors.mutedForeground} />
                  <Text style={styles.businessDetailText}>{business.phone}</Text>
                </View>
              )}
            </View>
            {business.business_address && (
              <Text style={styles.businessAddress}>{business.business_address}</Text>
            )}
            {(() => {
              const lat = business.latitude != null ? Number(business.latitude) : null;
              const lon = business.longitude != null ? Number(business.longitude) : null;
              if (lat == null || lon == null || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
              return (
                <BusinessMapView
                  latitude={lat}
                  longitude={lon}
                  title={business.business_name}
                  height={200}
                />
              );
            })()}
            <View style={styles.followerBadge}>
              <Ionicons name="heart" size={14} color={Colors.destructive} />
              <Text style={styles.followerCount}>
                {business.follower_count || 0} followers
              </Text>
            </View>
          </View>
        </View>
        {isAuthenticated && user?.role === 'customer' && (
          <TouchableOpacity
            style={[styles.followButton, following && styles.followButtonActive]}
            onPress={handleFollow}
            disabled={togglingFollow}
          >
            {togglingFollow ? (
              <ActivityIndicator size="small" color={following ? Colors.foreground : Colors.primaryForeground} />
            ) : (
              <>
                <Ionicons
                  name={following ? 'heart' : 'heart-outline'}
                  size={18}
                  color={following ? Colors.foreground : Colors.primaryForeground}
                />
                <Text style={[styles.followButtonText, following && styles.followButtonTextActive]}>
                  {following ? 'Following' : 'Follow'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Posts Section */}
      {posts.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Updates</Text>
          {posts.map((post) => (
            <View key={post.id} style={styles.postCard}>
              <Text style={styles.postContent}>{post.content}</Text>
              {post.images && post.images.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.postImages}>
                  {post.images.map((img, idx) => (
                    <Image
                      key={idx}
                      source={{ uri: img }}
                      style={styles.postImage}
                      resizeMode="cover"
                    />
                  ))}
                </ScrollView>
              )}
              <Text style={styles.postDate}>
                {new Date(post.created_at).toLocaleDateString()}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Products Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Products</Text>
        </View>
        {products.length > 0 ? (
          <View style={styles.productsGrid}>
            {products.map((product) => (
              <TouchableOpacity
                key={product.id}
                style={styles.productCard}
                onPress={() => router.push(`/product/${product.id}`)}
              >
                <Image source={{ uri: product.image }} style={styles.productImage} />
                <View style={styles.productInfo}>
                  <Text style={styles.productName} numberOfLines={2}>
                    {product.name}
                  </Text>
                  <Text style={styles.productPrice}>£{product.price.toFixed(2)}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={styles.emptyProductsContainer}>
            <Text style={styles.emptyProductsText}>No products available</Text>
          </View>
        )}
      </View>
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  emptyTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginTop: Spacing.md,
    marginBottom: Spacing.lg,
  },
  backButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  backButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  bannerContainer: {
    width: '100%',
    height: 200,
    backgroundColor: Colors.muted,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  bannerPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.muted + '40',
  },
  businessInfoCard: {
    backgroundColor: Colors.card,
    marginTop: -40,
    marginHorizontal: Spacing.md,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  businessInfoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  businessInfoContent: {
    flex: 1,
  },
  businessName: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
  },
  businessTypeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.secondary + '30',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  businessTypeText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    fontWeight: Typography.weights.medium,
  },
  businessDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  businessDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  businessDetailText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  businessAddress: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.sm,
  },
  followerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.secondary + '20',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    alignSelf: 'flex-start',
  },
  followerCount: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
    fontWeight: Typography.weights.medium,
  },
  followButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.md,
  },
  followButtonActive: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  followButtonText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.primaryForeground,
  },
  followButtonTextActive: {
    color: Colors.foreground,
  },
  section: {
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.md,
  },
  postCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  postContent: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
    lineHeight: 20,
  },
  postImages: {
    marginBottom: Spacing.sm,
  },
  postImage: {
    width: 200,
    height: 200,
    borderRadius: BorderRadius.md,
    marginRight: Spacing.sm,
  },
  postDate: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  productCard: {
    width: '47%',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  productImage: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: Colors.muted,
  },
  productInfo: {
    padding: Spacing.sm,
  },
  productName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
    minHeight: 36,
  },
  productPrice: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  emptyProductsContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  emptyProductsText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
  },
});

