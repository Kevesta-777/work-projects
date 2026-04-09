import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';
import { apiClient } from '@/lib/api';
import { UserPoints, Product } from '@/types/product';
import { BusinessMapView } from '@/components/BusinessMapView';

interface BusinessProfile {
  id: string;
  business_name: string;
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

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, isAuthenticated, isBusiness } = useAuth();
  const [loading, setLoading] = useState(false);
  const [userPoints, setUserPoints] = useState<UserPoints | null>(null);
  const [loadingPoints, setLoadingPoints] = useState(false);
  
  // Business profile state
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null);
  const [businessPosts, setBusinessPosts] = useState<BusinessPost[]>([]);
  const [businessProducts, setBusinessProducts] = useState<Product[]>([]);
  const [loadingBusinessProfile, setLoadingBusinessProfile] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [following, setFollowing] = useState(false);
  const [togglingFollow, setTogglingFollow] = useState(false);
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [notificationsUnread, setNotificationsUnread] = useState(0);

  useEffect(() => {
    if (isAuthenticated && user?.role === 'customer') {
      fetchUserPoints();
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const role = user.role === 'business' ? 'business' : 'customer';
    apiClient.get<{ count: number }>(`/notifications/unread-count?role=${role}`).then((res) => {
      if (res.success && res.data) setNotificationsUnread(res.data.count ?? 0);
    });
  }, [isAuthenticated, user]);

  // Fetch business profile data if user is a business
  useEffect(() => {
    if (isBusiness && isAuthenticated && user) {
      fetchBusinessId();
    }
  }, [isBusiness, isAuthenticated, user]);

  useEffect(() => {
    if (businessId) {
      fetchBusinessProfile();
      fetchBusinessPosts();
      fetchBusinessProducts();
    }
  }, [businessId]);

  const fetchBusinessId = async () => {
    try {
      const response = await apiClient.get<{ id: string }>('/business/profile');
      if (response.success && response.data) {
        setBusinessId(response.data.id);
      }
    } catch (err) {
      console.error('Failed to fetch business ID:', err);
      setLoadingBusinessProfile(false);
    }
  };

  const fetchBusinessProfile = async () => {
    if (!businessId) return;
    try {
      const response = await apiClient.get<BusinessProfile>(`/business/${businessId}/public`);
      if (response.success && response.data) {
        setBusinessProfile(response.data);
        setFollowing(response.data.isFollowing || false);
      }
    } catch (err) {
      console.error('Failed to fetch business profile:', err);
    } finally {
      setLoadingBusinessProfile(false);
      setRefreshing(false);
    }
  };

  const fetchBusinessPosts = async () => {
    if (!businessId) return;
    try {
      const response = await apiClient.get<BusinessPost[]>(`/business/${businessId}/posts`);
      if (response.success && Array.isArray(response.data)) {
        setBusinessPosts(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch business posts:', err);
    }
  };

  const fetchBusinessProducts = async () => {
    if (!businessId) return;
    try {
      const response = await apiClient.get<any>(`/products?businessId=${businessId}&isApproved=true`);
      if (response.success) {
        let products: any[] = [];
        if (Array.isArray(response.data)) {
          products = response.data;
        } else if (response.data && typeof response.data === 'object' && 'products' in response.data && Array.isArray(response.data.products)) {
          products = response.data.products;
        }
        
        setBusinessProducts(
          products.map((p: any) => ({
            id: p.id,
            name: p.name,
            price: parseFloat(p.price) || 0,
            business: p.business_name || p.retailer_name || businessProfile?.business_name || 'Business',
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
    if (!isAuthenticated || !businessId) {
      Alert.alert('Login required', 'Please login to follow businesses');
      return;
    }

    setTogglingFollow(true);
    try {
      let response;
      if (following) {
        response = await apiClient.delete(`/business/${businessId}/follow`);
      } else {
        response = await apiClient.post(`/business/${businessId}/follow`, {});
      }

      if (response.success) {
        setFollowing(!following);
        if (businessProfile) {
          setBusinessProfile({
            ...businessProfile,
            follower_count: following
              ? (businessProfile.follower_count || 0) - 1
              : (businessProfile.follower_count || 0) + 1,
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
    if (businessId) {
      fetchBusinessProfile();
      fetchBusinessPosts();
      fetchBusinessProducts();
    }
  };

  const fetchUserPoints = async () => {
    setLoadingPoints(true);
    try {
      const response = await apiClient.get<UserPoints>('/user/points');
      if (response.success && response.data) {
        setUserPoints(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch user points:', err);
    } finally {
      setLoadingPoints(false);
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
            setLoading(true);
            try {
              await logout();
              router.replace('/auth/login');
            } catch (error) {
              Alert.alert('Error', 'Failed to logout');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleDeleteAccount = async () => {
    Alert.alert(
      'Delete account',
      'This will permanently delete your account and associated data such as your cart and wishlist. This action cannot be undone. Do you want to continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              const response = await apiClient.delete('/account');
              if (!response.success) {
                Alert.alert('Deletion failed', response.message || 'Unable to delete your account right now.');
              } else {
                await logout();
                Alert.alert('Account deleted', 'Your account has been deleted successfully.');
                router.replace('/welcome');
              }
            } catch (err: any) {
              console.error('Failed to delete account:', err);
              Alert.alert('Deletion failed', err?.message || 'Unable to delete your account right now.');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const getDashboardRoute = () => {
    if (user?.role === 'admin') {
      return '/admin/dashboard';
    } else if (user?.role === 'business') {
      return '/business-tabs/dashboard';
    } else {
      return '/tabs/orders';
    }
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="person-outline" size={64} color={Colors.mutedForeground} />
        <Text style={styles.emptyTitle}>Sign in to view your profile</Text>
        <TouchableOpacity
          style={styles.signInButton}
          onPress={() => router.push('/auth/login')}
        >
          <Text style={styles.signInButtonText}>Sign In</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Show business public profile if user is a business
  if (isBusiness && isAuthenticated) {
    if (loadingBusinessProfile) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      );
    }

    if (!businessProfile) {
      return (
        <View style={styles.emptyContainer}>
          <Ionicons name="storefront-outline" size={64} color={Colors.mutedForeground} />
          <Text style={styles.emptyTitle}>Business profile not found</Text>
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
          {businessProfile.banner_image ? (
            <Image
              source={{ uri: businessProfile.banner_image }}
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
              <Text style={styles.businessName}>{businessProfile.business_name}</Text>
              <View style={styles.businessDetails}>
                {(businessProfile.city || businessProfile.postcode) && (
                  <View style={styles.businessDetailItem}>
                    <Ionicons name="location" size={14} color={Colors.mutedForeground} />
                    <Text style={styles.businessDetailText}>
                      {businessProfile.city}
                      {businessProfile.postcode && `, ${businessProfile.postcode}`}
                    </Text>
                  </View>
                )}
                {businessProfile.phone && (
                  <View style={styles.businessDetailItem}>
                    <Ionicons name="call" size={14} color={Colors.mutedForeground} />
                    <Text style={styles.businessDetailText}>{businessProfile.phone}</Text>
                  </View>
                )}
              </View>
              {businessProfile.business_address && (
                <Text style={styles.businessAddress}>{businessProfile.business_address}</Text>
              )}
              <View style={styles.followerBadge}>
                <Ionicons name="heart" size={14} color={Colors.destructive} />
                <Text style={styles.followerCount}>
                  {businessProfile.follower_count || 0} followers
                </Text>
              </View>
            </View>
            <View style={styles.businessActions}>
              <TouchableOpacity
                style={styles.settingsButton}
                onPress={() => router.push('/business-tabs/settings')}
              >
                <Ionicons name="settings-outline" size={20} color={Colors.primary} />
                <Text style={styles.settingsButtonText}>Settings</Text>
              </TouchableOpacity>
            </View>
          </View>
          {(() => {
            const lat = businessProfile.latitude != null ? Number(businessProfile.latitude) : null;
            const lon = businessProfile.longitude != null ? Number(businessProfile.longitude) : null;
            if (lat == null || lon == null || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
            return (
              <BusinessMapView
                latitude={lat}
                longitude={lon}
                title={businessProfile.business_name}
                height={200}
              />
            );
          })()}
        </View>

        {/* Posts Section */}
        {businessPosts.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Updates</Text>
            {businessPosts.map((post) => (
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
            <TouchableOpacity onPress={() => router.push('/business-tabs/products')}>
              <Text style={styles.seeAllText}>See all</Text>
            </TouchableOpacity>
          </View>
          {businessProducts.length > 0 ? (
            <View style={styles.productsGrid}>
              {businessProducts.slice(0, 4).map((product) => (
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

        {/* Business account actions */}
        <View style={styles.logoutSection}>
          <TouchableOpacity
            style={styles.deleteAccountButton}
            onPress={handleDeleteAccount}
            disabled={loading}
          >
            <Ionicons name="trash" size={24} color={Colors.destructive} />
            <Text style={styles.deleteAccountText}>Delete account</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.destructive} />
            ) : (
              <>
                <Ionicons name="log-out" size={24} color={Colors.destructive} />
                <Text style={styles.logoutButtonText}>Logout</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollViewToTop>
    );
  }

  return (
    <ScrollViewToTop style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user?.username?.substring(0, 2).toUpperCase() || 'U'}
            </Text>
          </View>
        </View>
        <Text style={styles.username}>{user?.username || 'User'}</Text>
        <Text style={styles.email}>{user?.email || ''}</Text>
      </View>

      {/* Dashboard Button */}
      <View style={styles.menuSection}>
        <TouchableOpacity
          style={styles.dashboardButton}
          onPress={() => router.push(getDashboardRoute() as any)}
        >
          <Ionicons name={user?.role ==="business" ? "grid" : "receipt"} size={24} color={Colors.primaryForeground} />
          <Text style={styles.dashboardButtonText}>
            {user?.role === 'business' ? 'Business Dashboard' : user?.role === 'admin' ? 'Admin Dashboard' : 'My Orders'}
          </Text>
          <Ionicons name="chevron-forward" size={20} color={Colors.primaryForeground} />
        </TouchableOpacity>
      </View>

      {/* Customer-specific menu items */}
      {user?.role === 'customer' && (
        <View style={styles.menuSection}>
          {userPoints && (
            <View style={styles.pointsCard}>
              <View style={styles.pointsHeader}>
                <Ionicons name="gift" size={24} color={Colors.accent} />
                <View style={styles.pointsInfo}>
                  <Text style={styles.pointsLabel}>Available Balance</Text>
                  <Text style={styles.pointsBalance}>£{userPoints.balance.toFixed(2)}</Text>
                </View>
              </View>
            </View>
          )}
        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => router.push('/points')}
        >
          <Ionicons name="gift" size={24} color={Colors.primary} />
          <Text style={styles.menuItemText}>My Points</Text>
          <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
        </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/wishlist')}
          >
            <Ionicons name="heart" size={24} color={Colors.primary} />
            <Text style={styles.menuItemText}>Wishlist</Text>
            <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
          </TouchableOpacity>
      </View>
      )}

      <View style={styles.menuSection}>
        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => (router as any).push('/notifications')}
        >
          <Ionicons name="notifications" size={24} color={Colors.primary} />
          <Text style={styles.menuItemText}>Notifications</Text>
          {notificationsUnread > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>{notificationsUnread > 99 ? '99+' : notificationsUnread}</Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => {
            Alert.alert('Info', 'Settings feature coming soon');
          }}
        >
          <Ionicons name="settings" size={24} color={Colors.primary} />
          <Text style={styles.menuItemText}>Settings</Text>
          <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => {
            Alert.alert('Info', 'Help & Support feature coming soon');
          }}
        >
          <Ionicons name="help-circle" size={24} color={Colors.primary} />
          <Text style={styles.menuItemText}>Help & Support</Text>
          <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      {/* Legal Section */}
      <View style={styles.menuSection}>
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

      <View style={styles.logoutSection}>
        <TouchableOpacity
          style={styles.deleteAccountButton}
          onPress={handleDeleteAccount}
          disabled={loading}
        >
          <Ionicons name="trash" size={20} color={Colors.destructive} />
          <Text style={styles.deleteAccountText}>Delete account</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={Colors.destructive} />
          ) : (
            <>
              <Ionicons name="log-out" size={24} color={Colors.destructive} />
              <Text style={styles.logoutButtonText}>Logout</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </ScrollViewToTop>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  signInButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  signInButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  header: {
    alignItems: 'center',
    padding: Spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  avatarContainer: {
    marginBottom: Spacing.md,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.primaryForeground,
  },
  username: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  email: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
  },
  menuSection: {
    marginTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.card,
  },
  menuItemText: {
    flex: 1,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    marginLeft: Spacing.md,
  },
  logoutSection: {
    marginTop: Spacing.xl,
    padding: Spacing.md,
  },
  deleteAccountButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.destructive,
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  deleteAccountText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.destructive,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.destructive,
    gap: Spacing.sm,
  },
  logoutButtonText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.destructive,
  },
  unreadBadge: {
    backgroundColor: Colors.destructive,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginRight: Spacing.sm,
  },
  unreadBadgeText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
  dashboardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    margin: Spacing.md,
    gap: Spacing.sm,
  },
  dashboardButtonText: {
    flex: 1,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.primaryForeground,
  },
  pointsCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    margin: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pointsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  pointsInfo: {
    flex: 1,
  },
  pointsLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xs,
  },
  pointsBalance: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  // Business Profile Styles
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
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
  businessActions: {
    gap: Spacing.sm,
  },
  settingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  settingsButtonText: {
    fontSize: Typography.sizes.sm,
    color: Colors.primary,
    fontWeight: Typography.weights.medium,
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
  seeAllText: {
    fontSize: Typography.sizes.sm,
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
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

