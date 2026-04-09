import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useNavigation } from 'expo-router';
import type { Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { Product } from '@/types/product';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';
import { CATEGORIES } from '@/lib/categories';

export default function HomeScreen() {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [addingToCart, setAddingToCart] = useState<string | null>(null);
  const { isAuthenticated, isBusiness, user } = useAuth();
  const router = useRouter();
  const navigation = useNavigation();
  const { width: windowWidth } = useWindowDimensions();

  // Set header right button
  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          onPress={() => {
            if (isBusiness && isAuthenticated) {
              router.push('/business-tabs/dashboard');
            } else {
              router.push('/business-auth/login');
            }
          }}
          style={{ marginRight: Spacing.md }}
        >
          <Ionicons name="storefront" size={24} color={Colors.foreground} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, isBusiness, isAuthenticated, router]);

  const fetchFeaturedProducts = async () => {
    try {
      const response = await apiClient.get<Product[]>('/products?isApproved=true');
      if (response.success && Array.isArray(response.data)) {
        const products = response.data.slice(0, 4).map((p: any) => ({
          id: p.id,
          name: p.name,
          price: parseFloat(p.price) || 0,
          business: p.business_name || 'Business',
            image: p.images?.[0] || 'https://via.placeholder.com/300',
            category: p.category,
            rating: p.averageRating || 0,
            reviews: p.reviewCount || 0,
            pickupTime: '30 mins',
            businessPostcode: p.postcode,
            businessCity: p.city,
        }));
        setFeaturedProducts(products);
      }
    } catch (error) {
      console.error('Failed to fetch featured products:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchFeaturedProducts();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchFeaturedProducts();
  };

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.append('q', searchQuery.trim());
    router.push(`/tabs/search?${params.toString()}`);
  };

  const handleAddToCart = async (productId: string, e: any) => {
    e.stopPropagation();
    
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

    setAddingToCart(productId);
    try {
      const response = await apiClient.post('/cart', {
        productId: productId,
        quantity: 1,
      });

      if (response.success) {
        Alert.alert('Success', 'Product added to cart');
      } else {
        Alert.alert('Error', response.message || 'Failed to add to cart');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to add to cart');
    } finally {
      setAddingToCart(null);
    }
  };

  return (
    <ScrollViewToTop
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Hero Section with Search - aligned with web */}
      <View style={styles.heroSection}>
        <View style={styles.heroContent}>
          <View style={styles.logoContainer}>
            <Image
              source={require('../../assets/images/logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.heroTitle}>
            Buy now and pick up in minutes, or book your service.
          </Text>
          <Text style={styles.heroSubtext}>
            A curated marketplace for independent businesses and local shops.
          </Text>

          {/* Single search bar - web style */}
          <View style={styles.searchContainer}>
            <View style={styles.searchInputRow}>
              <Ionicons name="search" size={20} color={Colors.mutedForeground} style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search"
                placeholderTextColor={Colors.mutedForeground}
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={handleSearch}
              />
              <TouchableOpacity onPress={handleSearch} style={styles.searchSubmit}>
                <Ionicons name="arrow-forward" size={22} color={Colors.primary} />
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.searchButton} onPress={handleSearch}>
              <Text style={styles.searchButtonText}>Search</Text>
            </TouchableOpacity>
          </View>

          {/* Quick links - Businesses, Services, Products (web) */}
          <View style={styles.quickLinks}>
            <TouchableOpacity onPress={() => router.push('/tabs/search')}>
              <Text style={styles.quickLink}>Businesses</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push('/tabs/search?tab=services')}>
              <Text style={styles.quickLink}>Services</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push('/tabs/search?tab=products')}>
              <Text style={styles.quickLink}>Products</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Features Section - web copy */}
      <View style={styles.featuresSection}>
        <View style={styles.featureCard}>
          <View style={styles.featureIconContainer}>
            <Ionicons name="heart" size={24} color={Colors.primary} />
          </View>
          <Text style={styles.featureTitle}>Support Local</Text>
          <Text style={styles.featureDescription}>
            Support Manchester's finest independent businesses and keep money in your community.
          </Text>
        </View>
        <View style={styles.featureCard}>
          <View style={styles.featureIconContainer}>
            <Ionicons name="leaf" size={24} color={Colors.primary} />
          </View>
          <Text style={styles.featureTitle}>Sustainable Choice</Text>
          <Text style={styles.featureDescription}>
            Reduce footprint by shopping hyper-locally.
          </Text>
        </View>
        <View style={styles.featureCard}>
          <View style={styles.featureIconContainer}>
            <Ionicons name="shield-checkmark" size={24} color={Colors.primary} />
          </View>
          <Text style={styles.featureTitle}>Verified Sellers</Text>
          <Text style={styles.featureDescription}>
            Every business is verified as independent and local.
          </Text>
        </View>
      </View>

      {/* Categories */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Explore Categories</Text>
            <Text style={styles.sectionSubtitle}>Find exactly what you&apos;re looking for.</Text>
          </View>
        </View>
        <View style={styles.categoriesGrid}>
          {CATEGORIES.map((category) => (
            <TouchableOpacity
              key={category.id}
              style={styles.categoryCard}
              onPress={() => router.push(`/tabs/search?category=${category.slug}`)}
            >
              <Text style={styles.categoryIcon}>{category.icon}</Text>
              <Text style={styles.categoryName}>{category.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* CTA Section - matches web: light bg, centered, pill buttons */}
      <View style={[styles.ctaSection, { paddingHorizontal: Math.max(Spacing.lg, windowWidth * 0.06) }]}>
        <View style={styles.ctaInner}>
          <Text style={styles.ctaTitle}>Ready to support local?</Text>
          <Text style={styles.ctaDescription}>Start your journey now.</Text>
          <View style={styles.ctaButtons}>
            <TouchableOpacity
              style={styles.ctaButtonPrimary}
              onPress={() => router.push('/tabs/search')}
              activeOpacity={0.8}
            >
              <Text style={styles.ctaButtonText}>Start Shopping</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.ctaButtonSecondary}
              onPress={() => router.push('/business-auth/signup')}
              activeOpacity={0.8}
            >
              <Text style={styles.ctaButtonTextSecondary}>Register Your Business</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ScrollViewToTop>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  heroSection: {
    backgroundColor: Colors.background,
    paddingTop: 60,
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.md,
  },
  heroContent: {
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
    width: '100%',
    minHeight: 80,
  },
  logo: {
    height: 80,
    width: 200,
    maxWidth: '90%',
  },
  heroTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: '800',
    color: Colors.foreground,
    marginBottom: Spacing.sm,
    textAlign: 'center',
    lineHeight: 32,
    paddingHorizontal: Spacing.sm,
  },
  heroSubtext: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    marginBottom: Spacing.lg,
    textAlign: 'center',
    paddingHorizontal: Spacing.sm,
  },
  searchContainer: {
    width: '100%',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: Spacing.md,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.input,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    paddingVertical: Spacing.sm,
  },
  searchSubmit: {
    padding: Spacing.xs,
  },
  searchButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  searchButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  quickLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    marginTop: Spacing.sm,
  },
  quickLink: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  progressSection: {
    backgroundColor: Colors.muted,
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  progressLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    letterSpacing: 1.5,
    color: Colors.primary,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
  },
  progressTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: '800',
    color: Colors.foreground,
    marginBottom: Spacing.lg,
  },
  statsRow: {
    gap: Spacing.lg,
  },
  statBlock: {
    marginBottom: Spacing.lg,
  },
  statNumberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.sm,
  },
  statNumber: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: '800',
    color: Colors.primary,
  },
  statNumberDark: {
    color: Colors.foreground,
  },
  statUnit: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.medium,
    color: Colors.mutedForeground,
  },
  statCaption: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: Spacing.xs,
  },
  neighbourhoodHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.lg,
    gap: Spacing.md,
  },
  neighbourhoodHeaderText: {
    flex: 1,
  },
  neighbourhoodLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    letterSpacing: 1.5,
    color: Colors.primary,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
  },
  neighbourhoodTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: '800',
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  neighbourhoodSubtitle: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
  },
  featuresSection: {
    backgroundColor: Colors.secondary + '33',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.border + '66',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.xl,
  },
  featureCard: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  featureIconContainer: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary + '1A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  featureTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  featureDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    textAlign: 'center',
    lineHeight: 20,
  },
  section: {
    padding: Spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.xl,
  },
  sectionTitleContainer: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    marginTop: Spacing.md,
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    textAlign: 'center',
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  sectionSubtitle: {
    textAlign: 'center',
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  seeAllContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  seeAll: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  categoryCard: {
    width: '47%',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
  },
  categoryIcon: {
    fontSize: 40,
    marginBottom: Spacing.sm,
  },
  categoryName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
    textAlign: 'center',
  },
  featuredSection: {
    padding: Spacing.xl,
    backgroundColor: Colors.secondary + '4D',
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  productCard: {
    width: '49%',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border + '99',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productImageContainer: {
    position: 'relative',
    width: '100%',
    aspectRatio: 1,
  },
  productImage: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.muted,
  },
  productInfo: {
    padding: Spacing.md,
  },
  productHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  businessContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flex: 1,
  },
  productBusiness: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    flex: 1,
  },
  productHeaderRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  productHeaderRatingText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
  },
  productHeaderRatingCount: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  productName: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
    lineHeight: 20,
  },
  pickupBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.success + '20',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    gap: 4,
    marginBottom: Spacing.sm,
    alignSelf: 'flex-start',
  },
  pickupText: {
    fontSize: Typography.sizes.xs,
    color: Colors.success,
    fontWeight: Typography.weights.medium,
  },
  productPriceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  productPrice: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  addToCartButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
  },
  addToCartText: {
    textAlign: 'center',
    fontSize: Typography.sizes.xs,
    color: 'white',
    fontWeight: Typography.weights.medium,
  },
  loadingContainer: {
    padding: Spacing.xxl,
    alignItems: 'center',
  },
  emptyContainer: {
    padding: Spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    textAlign: 'center',
  },
  ctaSection: {
    paddingVertical: Spacing.xxl,
    marginBottom: Spacing.xl,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaInner: {
    maxWidth: 448,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaTitle: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: '800',
    color: Colors.foreground,
    marginBottom: Spacing.md,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  ctaDescription: {
    fontSize: Typography.sizes.xl,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xl,
    textAlign: 'center',
  },
  ctaButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.md,
    width: '100%',
  },
  ctaButtonPrimary: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 300,
  },
  ctaButtonSecondary: {
    backgroundColor: Colors.card,
    borderWidth: 2,
    borderColor: Colors.border,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 300,
  },
  ctaButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  ctaButtonTextSecondary: {
    color: Colors.foreground,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
