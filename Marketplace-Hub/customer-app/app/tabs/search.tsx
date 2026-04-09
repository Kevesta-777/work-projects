import { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TouchableWithoutFeedback,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { Product, Category } from '@/types/product';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';
import PriceRangeInput from '@/components/PriceRangeInput';
import { useAuth } from '@/contexts/AuthContext';

export default function SearchScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const navigation = useNavigation();
  const { isAuthenticated, user } = useAuth();
  const [searchInput, setSearchInput] = useState(params.q as string || '');
  const [searchDebounced, setSearchDebounced] = useState(params.q as string || '');
  const [filterLocation, setFilterLocation] = useState(params.loc as string || '');
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 1000]);
  const [sortBy, setSortBy] = useState('featured');
  const [loading, setLoading] = useState(false);
  const [loadingServices, setLoadingServices] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [addingToCart, setAddingToCart] = useState<string | null>(null);
  const [wishlistStatus, setWishlistStatus] = useState<Record<string, boolean>>({});
  const [togglingWishlist, setTogglingWishlist] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'products' | 'services'>('all');

  // Set header right button
  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          onPress={() => setFilterModalVisible(true)}
          style={{ marginRight: Spacing.md }}
        >
          <Ionicons name="filter" size={24} color={Colors.foreground} />
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  useEffect(() => {
    const fetchCategories = async () => {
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
    fetchCategories();
  }, []);

  useEffect(() => {
    const query = params.q as string || '';
    const locationQuery = params.loc as string || '';
    // Only update if different to avoid unnecessary re-renders
    if (query !== searchInput) setSearchInput(query);
    if (locationQuery !== filterLocation) setFilterLocation(locationQuery);
    
    // Parse price range from URL params
    if (params.minPrice && params.maxPrice) {
      const minPrice = parseFloat(params.minPrice as string);
      const maxPrice = parseFloat(params.maxPrice as string);
      if (!isNaN(minPrice) && !isNaN(maxPrice) && minPrice >= 0 && maxPrice >= minPrice) {
        setPriceRange([minPrice, maxPrice]);
      }
    } else if (!params.minPrice && !params.maxPrice) {
      // Reset to default if no price params
      setPriceRange([0, 1000]);
    }
  }, [params.q, params.loc, params.minPrice, params.maxPrice]);

  // Parse categories from URL params
  useEffect(() => {
    if (params.categories && categories.length > 0) {
      const categoryNames = (params.categories as string).split(',').filter(Boolean);
      // Convert category names to IDs
      const categoryIds = categoryNames
        .map(name => categories.find(c => c.name === name)?.id)
        .filter(Boolean) as string[];
      setSelectedCategories(categoryIds);
    } else if (!params.categories) {
      // Reset if no categories in URL
      setSelectedCategories([]);
    }
  }, [params.categories, categories]);

  // Debounce search input so we don't hit the API on every keystroke (reduces load, faster UX on mobile)
  const SEARCH_DEBOUNCE_MS = 400;
  useEffect(() => {
    const t = setTimeout(() => setSearchDebounced(searchInput), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      setError(null);
      try {
        const searchParams = new URLSearchParams();
        if (searchDebounced.trim()) {
          searchParams.append('search', searchDebounced.trim());
        }
        if (filterLocation.trim()) {
          searchParams.append('location', filterLocation.trim());
        }
        if (selectedCategories.length > 0) {
          const categoryNames = selectedCategories
            .map(id => {
            const cat = categories.find(c => c.id === id);
            return cat?.name;
            })
            .filter(Boolean) as string[];
          if (categoryNames.length > 0) {
            // API expects single category or comma-separated
            searchParams.append('category', categoryNames[0]); // API may only support one category
          }
        }
        searchParams.set('limit', '24');

        const response = await apiClient.get<Product[]>(`/products?${searchParams.toString()}`);
        if (response.success && Array.isArray(response.data)) {
          setProducts(response.data.map((p: any) => {
            // Ensure price is always a number
            const productPrice = typeof p.price === 'string' 
              ? parseFloat(p.price) 
              : (typeof p.price === 'number' ? p.price : 0);
            
            return {
            id: p.id,
            name: p.name,
              price: isNaN(productPrice) ? 0 : productPrice,
            business: p.business_name || 'Business',
            image: p.images?.[0] || 'https://via.placeholder.com/300',
            category: p.category,
            rating: p.averageRating || 0,
            reviews: p.reviewCount || 0,
            pickupTime: '30 mins',
            retailerPostcode: p.postcode,
            retailerCity: p.city,
            };
          }));
        } else {
          setProducts([]);
        }
      } catch (err: any) {
        setError(err.message);
        setProducts([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    };

    const fetchServices = async () => {
      setLoadingServices(true);
      try {
        const searchParams = new URLSearchParams();
        if (searchDebounced.trim()) {
          searchParams.append('search', searchDebounced.trim());
        }
        searchParams.set('limit', '24');

        const response = await apiClient.get<any[]>(`/services?${searchParams.toString()}`);
        if (response.success && Array.isArray(response.data)) {
          // Transform API data to match service interface
          const transformedServices = response.data.map((s: any) => ({
            id: s.id,
            name: s.name || '',
            description: s.description || '',
            price: parseFloat(s.price) || 0,
            category: s.category || '',
            images: Array.isArray(s.images) ? s.images : (s.images ? [s.images] : []),
            duration_minutes: parseInt(s.duration_minutes) || 60,
            business_name: s.business_name || s.retailer_name || 'Business',
            business_id: s.business_id || s.retailer_id || '',
            retailer_name: s.business_name || s.retailer_name || 'Business', // Legacy support
            retailer_id: s.business_id || s.retailer_id || '', // Legacy support
            reviewCount: s.review_count || s.reviewCount || 0,
            averageRating: s.average_rating || s.averageRating || 0,
          }));
          setServices(transformedServices);
        } else {
          setServices([]);
        }
      } catch (err) {
        console.error('Failed to load services:', err);
        setServices([]);
      } finally {
        setLoadingServices(false);
      }
    };

    if (categories.length > 0 || selectedCategories.length === 0) {
      fetchProducts();
      fetchServices();
    }
  }, [searchDebounced, filterLocation, selectedCategories, categories]);

  // Check wishlist status for products when authenticated
  useEffect(() => {
    if (isAuthenticated && products.length > 0) {
      checkWishlistStatus();
    }
  }, [isAuthenticated, products]);

  const checkWishlistStatus = async () => {
    if (!isAuthenticated || products.length === 0) return;
    
    try {
      const productIds = products.map(p => p.id);
      const response = await apiClient.post<string[]>('/wishlist/check', {
        productIds: productIds,
      });
      
      if (response.success && response.data && Array.isArray(response.data)) {
        const statusMap: Record<string, boolean> = {};
        productIds.forEach(id => {
          statusMap[id] = response.data?.includes(id) || false;
        });
        setWishlistStatus(statusMap);
      }
    } catch (err) {
      // Silently fail - wishlist is optional
      console.error('Failed to check wishlist status:', err);
    }
  };

  const handleToggleWishlist = async (productId: string, e: any) => {
    e.stopPropagation();
    
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Please login to add items to wishlist', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => router.push('/auth/login') },
      ]);
      return;
    }

    setTogglingWishlist(productId);
    const currentStatus = wishlistStatus[productId] || false;
    const newStatus = !currentStatus;
    
    try {
      if (currentStatus) {
        // Remove from wishlist
        const response = await apiClient.delete(`/wishlist/${productId}`);
        if (response.success) {
          setWishlistStatus(prev => ({ ...prev, [productId]: false }));
          Alert.alert('Success', 'Removed from wishlist');
        } else {
          Alert.alert('Error', response.message || 'Failed to remove from wishlist');
        }
      } else {
        // Add to wishlist
        const response = await apiClient.post(`/wishlist/${productId}`);
        if (response.success) {
          setWishlistStatus(prev => ({ ...prev, [productId]: true }));
          Alert.alert('Success', 'Added to wishlist');
        } else {
          Alert.alert('Error', response.message || 'Failed to add to wishlist');
        }
      }
    } catch (err: any) {
      // Revert on error
      setWishlistStatus(prev => ({ ...prev, [productId]: currentStatus }));
      Alert.alert('Error', err.message || 'Failed to update wishlist');
    } finally {
      setTogglingWishlist(null);
    }
  };

  const filteredAndSortedProducts = useMemo(() => {
    let filtered = [...products];

    // Apply category filter (client-side for multiple categories)
    if (selectedCategories.length > 0) {
      const categoryNames = selectedCategories
        .map(catId => {
          const cat = categories.find(c => c.id === catId);
          return cat?.name;
        })
        .filter(Boolean) as string[];
      
      if (categoryNames.length > 0) {
        filtered = filtered.filter(p => 
          categoryNames.includes(p.category)
      );
      }
    }

    // Apply price filter (client-side)
    filtered = filtered.filter(p => {
      // Ensure price is a valid number
      let price: number;
      if (typeof p.price === 'string') {
        price = parseFloat(p.price);
        if (isNaN(price)) price = 0;
      } else if (typeof p.price === 'number') {
        price = p.price;
      } else {
        price = 0;
      }
      
      // Ensure priceRange values are numbers
      const minPrice = Number(priceRange[0]) || 0;
      const maxPrice = Number(priceRange[1]) || 1000;
      
      // Filter: price must be >= minPrice AND <= maxPrice
      const isInRange = price >= minPrice && price <= maxPrice;
      
      return isInRange;
    });

    // Apply sorting
    switch (sortBy) {
      case 'price-low':
        filtered.sort((a, b) => a.price - b.price);
        break;
      case 'price-high':
        filtered.sort((a, b) => b.price - a.price);
        break;
      case 'rating':
        filtered.sort((a, b) => b.rating - a.rating);
        break;
      default:
        break;
    }

    return filtered;
  }, [products, selectedCategories, categories, priceRange, sortBy]);

  const filteredAndSortedServices = useMemo(() => {
    let filtered = [...services];

    // Apply category filter (client-side for multiple categories)
    if (selectedCategories.length > 0) {
      const categoryNames = selectedCategories
        .map(catId => {
          const cat = categories.find(c => c.id === catId);
          return cat?.name;
        })
        .filter(Boolean) as string[];
      
      if (categoryNames.length > 0) {
        filtered = filtered.filter(s => 
          categoryNames.includes(s.category)
        );
      }
    }

    // Apply price filter (client-side)
    filtered = filtered.filter(s => {
      // Ensure price is a valid number
      let price: number;
      if (typeof s.price === 'string') {
        price = parseFloat(s.price);
        if (isNaN(price)) price = 0;
      } else if (typeof s.price === 'number') {
        price = s.price;
      } else {
        price = 0;
      }
      
      // Ensure priceRange values are numbers
      const minPrice = Number(priceRange[0]) || 0;
      const maxPrice = Number(priceRange[1]) || 1000;
      
      // Filter: price must be >= minPrice AND <= maxPrice
      const isInRange = price >= minPrice && price <= maxPrice;
      
      return isInRange;
    });

    // Apply sorting
    switch (sortBy) {
      case 'price-low':
        filtered.sort((a, b) => (a.price || 0) - (b.price || 0));
        break;
      case 'price-high':
        filtered.sort((a, b) => (b.price || 0) - (a.price || 0));
        break;
      case 'rating':
        filtered.sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0));
        break;
      default:
        break;
    }

    return filtered;
  }, [services, selectedCategories, categories, priceRange, sortBy]);

  const handleSearch = () => {
    const searchParams = new URLSearchParams();
    if (searchInput.trim()) searchParams.append('q', searchInput.trim());
    if (filterLocation.trim()) searchParams.append('loc', filterLocation.trim());
    router.push(`/tabs/search?${searchParams.toString()}`);
  };

  const handleCategoryToggle = (categoryId: string) => {
    setSelectedCategories(prev =>
      prev.includes(categoryId)
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const onRefresh = () => {
    setRefreshing(true);
    // Trigger re-fetch
    setSearchInput(searchInput);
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

  const handleAddServiceToCart = async (serviceId: string, e: any) => {
    e.stopPropagation();
    
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Please login to add items to cart', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => router.push('/auth/login') },
      ]);
      return;
    }

    // Only customers can add services to cart
    if (user?.role !== 'customer') {
      Alert.alert('Access Denied', 'Only customers can add services to cart. Please login as a customer.');
      return;
    }

    setAddingToCart(serviceId);
    try {
      const response = await apiClient.post(`/cart/services/${serviceId}`, {
        quantity: 1,
      });

      if (response.success) {
        Alert.alert('Success', 'Service added to cart');
      } else {
        Alert.alert('Error', response.message || 'Failed to add to cart');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to add to cart');
    } finally {
      setAddingToCart(null);
    }
  };

  const handleApplyFilters = () => {
    // Close modal first
    setFilterModalVisible(false);
    
    // Update URL params using replace to avoid navigation
    const searchParams = new URLSearchParams();
    if (searchInput.trim()) searchParams.append('q', searchInput.trim());
    if (filterLocation.trim()) searchParams.append('loc', filterLocation.trim());
    if (selectedCategories.length > 0) {
      // Convert category IDs to names for URL
      const categoryNames = selectedCategories
        .map(id => {
          const cat = categories.find(c => c.id === id);
          return cat?.name;
        })
        .filter(Boolean) as string[];
      if (categoryNames.length > 0) {
        searchParams.append('categories', categoryNames.join(','));
      }
    }
    
    // Include price range in URL params
    if (priceRange[0] > 0 || priceRange[1] < 1000) {
      searchParams.append('minPrice', priceRange[0].toString());
      searchParams.append('maxPrice', priceRange[1].toString());
    }
    
    // Use replace instead of push to avoid navigation
    router.replace(`/tabs/search?${searchParams.toString()}`);
  };

  return (
    <View style={styles.container}>
      <ScrollViewToTop
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {searchInput ? `Results for "${searchInput}"` : 'All Items'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {filteredAndSortedProducts.length + filteredAndSortedServices.length > 0 ? (
              filterLocation 
                ? `Showing ${filteredAndSortedProducts.length + filteredAndSortedServices.length} result${filteredAndSortedProducts.length + filteredAndSortedServices.length !== 1 ? 's' : ''} near ${filterLocation}`
                : `Showing ${filteredAndSortedProducts.length + filteredAndSortedServices.length} result${filteredAndSortedProducts.length + filteredAndSortedServices.length !== 1 ? 's' : ''}`
            ) : (
              filterLocation 
                ? `No results found near ${filterLocation}`
                : 'No results found'
            )}
          </Text>
        </View>

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'all' && styles.tabActive]}
            onPress={() => setActiveTab('all')}
          >
            <Text style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}>
              All ({filteredAndSortedProducts.length + filteredAndSortedServices.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'products' && styles.tabActive]}
            onPress={() => setActiveTab('products')}
          >
            <Text style={[styles.tabText, activeTab === 'products' && styles.tabTextActive]}>
              Products ({filteredAndSortedProducts.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'services' && styles.tabActive]}
            onPress={() => setActiveTab('services')}
          >
            <Text style={[styles.tabText, activeTab === 'services' && styles.tabTextActive]}>
              Services ({filteredAndSortedServices.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Results Section */}
        <View style={styles.resultsSection}>
          {(loading || loadingServices) ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={Colors.primary} />
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : (
            <>
              {/* All Tab */}
              {activeTab === 'all' && (
                <>
                  {filteredAndSortedProducts.length === 0 && filteredAndSortedServices.length === 0 ? (
                    <View style={styles.emptyContainer}>
                      <Text style={styles.emptyText}>No results found</Text>
                      <Text style={styles.emptySubtext}>Try adjusting your search or filters</Text>
                    </View>
                  ) : (
                    <View style={styles.productsGrid}>
                      {filteredAndSortedProducts.map((product) => (
                        <TouchableOpacity
                          key={product.id}
                          style={styles.productCard}
                          onPress={() => router.push(`/product/${product.id}`)}
                        >
                          <View style={styles.productImageContainer}>
                            <Image source={{ uri: product.image }} style={styles.productImage} />
                            <TouchableOpacity
                              style={styles.wishlistButton}
                              onPress={(e) => handleToggleWishlist(product.id, e)}
                              disabled={togglingWishlist === product.id}
                            >
                              {togglingWishlist === product.id ? (
                                <ActivityIndicator size="small" color={wishlistStatus[product.id] ? Colors.destructive : Colors.foreground} />
                              ) : (
                                <Ionicons
                                  name={wishlistStatus[product.id] ? 'heart' : 'heart-outline'}
                                  size={20}
                                  color={wishlistStatus[product.id] ? Colors.destructive : Colors.foreground}
                                />
                              )}
                            </TouchableOpacity>
                          </View>
                          <View style={styles.productInfo}>
                            <View style={styles.productHeader}>
                              <View style={styles.businessContainer}>
                                <Ionicons name="location" size={12} color={Colors.mutedForeground} />
                                <Text style={styles.productBusiness} numberOfLines={1}>
                                  {product.business}
                                </Text>
                              </View>
                              {product.rating > 0 && (
                                <View style={styles.productHeaderRating}>
                                  <Ionicons name="star" size={12} color="#FFB800" />
                                  <Text style={styles.productHeaderRatingText}>{product.rating.toFixed(1)}</Text>
                                  <Text style={styles.productHeaderRatingCount}>({product.reviews || 0})</Text>
                                </View>
                              )}
                            </View>
                            <Text style={styles.productName} numberOfLines={2}>
                              {product.name}
                            </Text>
                            {product.pickupTime && (
                              <View style={styles.pickupBadge}>
                                <Ionicons name="time-outline" size={12} color={Colors.success} />
                                <Text style={styles.pickupText}>Pickup in {product.pickupTime}</Text>
                              </View>
                            )}
                            <View style={styles.productPriceContainer}>
                              <Text style={styles.productPrice}>£{product.price.toFixed(2)}</Text>
                              {isAuthenticated && user?.role === 'customer' && (
                                <TouchableOpacity
                                  style={styles.addToCartButton}
                                  onPress={(e) => handleAddToCart(product.id, e)}
                                  disabled={addingToCart === product.id}
                                >
                                  {addingToCart === product.id ? (
                                    <ActivityIndicator size="small" color={Colors.foreground} />
                                  ) : (
                                    <Text style={styles.addToCartText}>Add to Cart</Text>
                                  )}
                                </TouchableOpacity>
                              )}
                            </View>
                          </View>
                        </TouchableOpacity>
                      ))}
                      {filteredAndSortedServices.map((service) => (
                        <TouchableOpacity
                          key={service.id}
                          style={styles.productCard}
                          onPress={() => router.push(`/service/${service.id}`)}
                        >
                          <View style={styles.productImageContainer}>
                            <Image 
                              source={{ uri: service.images?.[0] || 'https://via.placeholder.com/300' }} 
                              style={styles.productImage} 
                            />
                            <View style={styles.serviceBadge}>
                              <Ionicons name="calendar" size={12} color={Colors.primaryForeground} />
                              <Text style={styles.serviceBadgeText}>Service</Text>
                            </View>
                          </View>
                          <View style={styles.productInfo}>
                            <View style={styles.productHeader}>
                              <View style={styles.businessContainer}>
                                <Ionicons name="location" size={12} color={Colors.mutedForeground} />
                                <Text style={styles.productBusiness} numberOfLines={1}>
                                  {service.business_name || service.retailer_name}
                                </Text>
                              </View>
                              {service.averageRating && service.averageRating > 0 && (
                                <View style={styles.productHeaderRating}>
                                  <Ionicons name="star" size={12} color="#FFB800" />
                                  <Text style={styles.productHeaderRatingText}>{Number(service.averageRating).toFixed(1)}</Text>
                                  <Text style={styles.productHeaderRatingCount}>({service.reviewCount || 0})</Text>
                                </View>
                              )}
                            </View>
                            <Text style={styles.productName} numberOfLines={2}>
                              {service.name}
                            </Text>
                            <View style={styles.pickupBadge}>
                              <Ionicons name="time-outline" size={12} color={Colors.primary} />
                              <Text style={styles.pickupText}>{service.duration_minutes || 60} min</Text>
                            </View>
                            <View style={styles.productPriceContainer}>
                              <Text style={styles.productPrice}>£{(service.price || 0).toFixed(2)}</Text>
                              {isAuthenticated && user?.role === 'customer' && (
                                <TouchableOpacity
                                  style={styles.addToCartButton}
                                  onPress={(e) => handleAddServiceToCart(service.id, e)}
                                  disabled={addingToCart === service.id}
                                >
                                  {addingToCart === service.id ? (
                                    <ActivityIndicator size="small" color={Colors.foreground} />
                                  ) : (
                                    <Text style={styles.addToCartText}>Book Now</Text>
                                  )}
                                </TouchableOpacity>
                              )}
                            </View>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </>
              )}

              {/* Products Tab */}
              {activeTab === 'products' && (
                <>
                  {filteredAndSortedProducts.length === 0 ? (
                    <View style={styles.emptyContainer}>
                      <Text style={styles.emptyText}>No products found</Text>
                      <Text style={styles.emptySubtext}>Try adjusting your search or filters</Text>
                    </View>
                  ) : (
                    <View style={styles.productsGrid}>
                      {filteredAndSortedProducts.map((product) => (
                        <TouchableOpacity
                          key={product.id}
                          style={styles.productCard}
                          onPress={() => router.push(`/product/${product.id}`)}
                        >
                          <View style={styles.productImageContainer}>
                            <Image source={{ uri: product.image }} style={styles.productImage} />
                            <TouchableOpacity
                              style={styles.wishlistButton}
                              onPress={(e) => handleToggleWishlist(product.id, e)}
                              disabled={togglingWishlist === product.id}
                            >
                              {togglingWishlist === product.id ? (
                                <ActivityIndicator size="small" color={wishlistStatus[product.id] ? Colors.destructive : Colors.foreground} />
                              ) : (
                                <Ionicons
                                  name={wishlistStatus[product.id] ? 'heart' : 'heart-outline'}
                                  size={20}
                                  color={wishlistStatus[product.id] ? Colors.destructive : Colors.foreground}
                                />
                              )}
                            </TouchableOpacity>
                          </View>
                          <View style={styles.productInfo}>
                            <View style={styles.productHeader}>
                              <View style={styles.businessContainer}>
                                <Ionicons name="location" size={12} color={Colors.mutedForeground} />
                                <Text style={styles.productBusiness} numberOfLines={1}>
                                  {product.business}
                                </Text>
                              </View>
                              {product.rating > 0 && (
                                <View style={styles.productHeaderRating}>
                                  <Ionicons name="star" size={12} color="#FFB800" />
                                  <Text style={styles.productHeaderRatingText}>{product.rating.toFixed(1)}</Text>
                                  <Text style={styles.productHeaderRatingCount}>({product.reviews || 0})</Text>
                                </View>
                              )}
                            </View>
                            <Text style={styles.productName} numberOfLines={2}>
                              {product.name}
                            </Text>
                            {product.pickupTime && (
                              <View style={styles.pickupBadge}>
                                <Ionicons name="time-outline" size={12} color={Colors.success} />
                                <Text style={styles.pickupText}>Pickup in {product.pickupTime}</Text>
                              </View>
                            )}
                            <View style={styles.productPriceContainer}>
                              <Text style={styles.productPrice}>£{product.price.toFixed(2)}</Text>
                              {isAuthenticated && user?.role === 'customer' && (
                                <TouchableOpacity
                                  style={styles.addToCartButton}
                                  onPress={(e) => handleAddToCart(product.id, e)}
                                  disabled={addingToCart === product.id}
                                >
                                  {addingToCart === product.id ? (
                                    <ActivityIndicator size="small" color={Colors.foreground} />
                                  ) : (
                                    <Text style={styles.addToCartText}>Add to Cart</Text>
                                  )}
                                </TouchableOpacity>
                              )}
                            </View>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </>
              )}

              {/* Services Tab */}
              {activeTab === 'services' && (
                <>
                  {filteredAndSortedServices.length === 0 ? (
                    <View style={styles.emptyContainer}>
                      <Text style={styles.emptyText}>No services found</Text>
                      <Text style={styles.emptySubtext}>Try adjusting your search or filters</Text>
                    </View>
                  ) : (
                    <View style={styles.productsGrid}>
                      {filteredAndSortedServices.map((service) => (
                        <TouchableOpacity
                          key={service.id}
                          style={styles.productCard}
                          onPress={() => router.push(`/service/${service.id}`)}
                        >
                          <View style={styles.productImageContainer}>
                            <Image 
                              source={{ uri: service.images?.[0] || 'https://via.placeholder.com/300' }} 
                              style={styles.productImage} 
                            />
                            <View style={styles.serviceBadge}>
                              <Ionicons name="calendar" size={12} color={Colors.primaryForeground} />
                              <Text style={styles.serviceBadgeText}>Service</Text>
                            </View>
                          </View>
                          <View style={styles.productInfo}>
                            <View style={styles.productHeader}>
                              <View style={styles.businessContainer}>
                                <Ionicons name="location" size={12} color={Colors.mutedForeground} />
                                <Text style={styles.productBusiness} numberOfLines={1}>
                                  {service.business_name || service.retailer_name}
                                </Text>
                              </View>
                              {service.averageRating && service.averageRating > 0 && (
                                <View style={styles.productHeaderRating}>
                                  <Ionicons name="star" size={12} color="#FFB800" />
                                  <Text style={styles.productHeaderRatingText}>{Number(service.averageRating).toFixed(1)}</Text>
                                  <Text style={styles.productHeaderRatingCount}>({service.reviewCount || 0})</Text>
                                </View>
                              )}
                            </View>
                            <Text style={styles.productName} numberOfLines={2}>
                              {service.name}
                            </Text>
                            <View style={styles.pickupBadge}>
                              <Ionicons name="time-outline" size={12} color={Colors.primary} />
                              <Text style={styles.pickupText}>{service.duration_minutes || 60} min</Text>
                            </View>
                            <View style={styles.productPriceContainer}>
                              <Text style={styles.productPrice}>£{(service.price || 0).toFixed(2)}</Text>
                              {isAuthenticated && user?.role === 'customer' && (
                                <TouchableOpacity
                                  style={styles.addToCartButton}
                                  onPress={(e) => handleAddServiceToCart(service.id, e)}
                                  disabled={addingToCart === service.id}
                                >
                                  {addingToCart === service.id ? (
                                    <ActivityIndicator size="small" color={Colors.foreground} />
                                  ) : (
                                    <Text style={styles.addToCartText}>Book Now</Text>
                                  )}
                                </TouchableOpacity>
                              )}
                            </View>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </>
              )}
            </>
          )}
        </View>
      </ScrollViewToTop>

      {/* Filter Modal */}
      <Modal
        visible={filterModalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setFilterModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Filters</Text>
                  <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                    <Ionicons name="close" size={24} color={Colors.foreground} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                  {/* Keyword Filter */}
                  <View style={styles.filterGroup}>
                    <Text style={styles.filterLabel}>Keyword</Text>
                    <View style={styles.filterInputWrapper}>
                      <Ionicons
                        name="search"
                        size={18}
                        color={Colors.mutedForeground}
                        style={styles.filterInputIcon}
                      />
                      <TextInput
                        style={styles.filterInput}
                        placeholder="Search by product or service"
                        placeholderTextColor={Colors.mutedForeground}
                        value={searchInput}
                        onChangeText={setSearchInput}
                        autoCapitalize="none"
                      />
                    </View>
                  </View>

                  {/* Postcode or City Filter */}
                  <View style={styles.filterGroup}>
                    <Text style={styles.filterLabel}>Postcode or City</Text>
                    <View style={styles.filterInputWrapper}>
                      <Ionicons name="location" size={18} color={Colors.mutedForeground} style={styles.filterInputIcon} />
                      <TextInput
                        style={styles.filterInput}
                        placeholder="e.g. SW1A 1AA or London"
                        placeholderTextColor={Colors.mutedForeground}
                        value={filterLocation}
                        onChangeText={setFilterLocation}
                      />
                    </View>
                  </View>

                  {/* Categories Filter */}
                  <View style={styles.filterGroup}>
                    <Text style={styles.filterLabel}>Categories</Text>
                    {loadingCategories ? (
                      <ActivityIndicator size="small" color={Colors.primary} />
                    ) : (
                      <View style={styles.categoriesList}>
                        {categories.map((category) => (
                          <TouchableOpacity
                            key={category.id}
                            style={[
                              styles.categoryCheckbox,
                              selectedCategories.includes(category.id) && styles.categoryCheckboxActive,
                            ]}
                            onPress={() => handleCategoryToggle(category.id)}
                          >
                            <Ionicons
                              name={selectedCategories.includes(category.id) ? 'checkbox' : 'square-outline'}
                              size={20}
                              color={selectedCategories.includes(category.id) ? Colors.primary : Colors.mutedForeground}
                            />
                            <Text
                              style={[
                                styles.categoryCheckboxText,
                                selectedCategories.includes(category.id) && styles.categoryCheckboxTextActive,
                              ]}
                            >
                              {category.name}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>

                  {/* Price Range Filter */}
                  <View style={styles.filterGroup}>
                    <Text style={styles.filterLabel}>Price Range</Text>
                    <PriceRangeInput
                      min={0}
                      max={1000}
                      values={priceRange}
                      onValuesChange={setPriceRange}
                    />
                  </View>
                </ScrollView>

                <View style={styles.modalFooter}>
                  <TouchableOpacity
                    style={styles.modalCancelButton}
                    onPress={() => setFilterModalVisible(false)}
                  >
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.applyButton} onPress={handleApplyFilters}>
                    <Text style={styles.applyButtonText}>Apply Filters</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  searchHeader: {
    backgroundColor: Colors.background,
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  searchContainer: {
    width: '100%',
    backgroundColor: Colors.background,
    padding: Spacing.lg,
    gap: Spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.input,
    padding: Spacing.sm,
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
  searchDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.sm,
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
  header: {
    padding: Spacing.xl,
  },
  headerTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  headerSubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  content: {
    flex: 1,
  },
  filterGroup: {
    marginBottom: Spacing.lg,
  },
  filterLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
    marginBottom: Spacing.sm,
  },
  filterInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.input,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterInputIcon: {
    marginRight: Spacing.sm,
  },
  filterInput: {
    flex: 1,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  categoriesList: {
    gap: Spacing.sm,
  },
  categoryCheckbox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  categoryCheckboxActive: {
    // Additional styling if needed
  },
  categoryCheckboxText: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
    fontWeight: Typography.weights.medium,
  },
  categoryCheckboxTextActive: {
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
  applyButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  applyButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  categoriesScroll: {
    marginBottom: Spacing.lg,
  },
  categoryFilter: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    marginRight: Spacing.sm,
  },
  categoryFilterActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  categoryFilterText: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
  },
  categoryFilterTextActive: {
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
  sortButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  sortButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  sortButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  sortButtonText: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
  },
  sortButtonTextActive: {
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
  resultsSection: {
    padding: Spacing.md,
  },
  resultsTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
    marginBottom: Spacing.md,
  },
  loadingContainer: {
    padding: Spacing.xxl,
    alignItems: 'center',
  },
  errorContainer: {
    padding: Spacing.md,
    backgroundColor: Colors.destructive + '20',
    borderRadius: BorderRadius.md,
  },
  errorText: {
    color: Colors.destructive,
    textAlign: 'center',
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  productCard: {
    width: '47%',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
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
  wishlistButton: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    width: 30,
    height: 30,
    borderRadius: 18,
    backgroundColor: Colors.background + 'E6',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  productRatingBadge: {
    position: 'absolute',
    bottom: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background + 'E6',
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    gap: 2,
  },
  productRatingText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
  },
  productRatingCount: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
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
  pickupTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primary + '15',
    paddingHorizontal: Spacing.xs,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    alignSelf: 'flex-start',
    marginBottom: Spacing.sm,
  },
  pickupTime: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.primary,
  },
  productFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: Spacing.sm,
  },
  productPriceContainer: {
    flexDirection: 'column',
    gap: Spacing.sm,
  },
  productPriceLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginBottom: 2,
  },
  productPrice: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  addToCartButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  addToCartText: {
    fontSize: Typography.sizes.xs,
    color: 'white',
    fontWeight: Typography.weights.medium,
  },
  emptyContainer: {
    padding: Spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.mutedForeground,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  emptySubtext: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalContent: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.xl,
    width: '100%',
    maxWidth: 500,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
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
    maxHeight: 500,
    flexGrow: 0,
    flexShrink: 1,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    backgroundColor: Colors.input,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalCancelText: {
    color: Colors.foreground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
  },
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    backgroundColor: Colors.input,
  },
  tabActive: {
    backgroundColor: Colors.primary,
  },
  tabText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.mutedForeground,
  },
  tabTextActive: {
    color: Colors.primaryForeground,
    fontWeight: Typography.weights.semibold,
  },
  serviceBadge: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary + 'E6',
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    gap: 4,
  },
  serviceBadgeText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.primaryForeground,
    textAlign: 'center',
  },
});

