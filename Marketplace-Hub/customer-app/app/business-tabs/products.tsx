import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { Product } from '@/types/product';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import CreateProductModal from '@/components/CreateProductModal';
import CreateServiceModal from '@/components/CreateServiceModal';

interface Service {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  images: string[];
  durationMinutes: number;
  maxParticipants: number;
  locationType: string;
  requiresStaff: boolean;
  isApproved: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function BusinessProductsScreen() {
  const router = useRouter();
  const { isBusiness } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createServiceModalOpen, setCreateServiceModalOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [editService, setEditService] = useState<Service | null>(null);
  const [editServiceModalOpen, setEditServiceModalOpen] = useState(false);
  const [deleteProduct, setDeleteProduct] = useState<Product | null>(null);
  const [deleteService, setDeleteService] = useState<Service | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [squareConnected, setSquareConnected] = useState<boolean | null>(null);

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login');
      return;
    }
    fetchProducts();
  }, [isBusiness]);

  const fetchProducts = async () => {
    try {
      // Fetch products
      const productsResponse = await apiClient.get<Product[]>('/business/products');
      if (productsResponse.success && Array.isArray(productsResponse.data)) {
        setProducts(productsResponse.data.map((p: any) => ({
          id: p.id,
          name: p.name,
          price: parseFloat(p.price) || 0,
          business: 'Your Business',
          image: p.images?.[0] || 'https://via.placeholder.com/300',
          category: p.category || '',
          rating: p.averageRating || 0,
          reviews: p.reviewCount || 0,
          pickupTime: '30 mins',
          isApproved: p.isApproved,
          stock: parseInt(p.stock) || 0,
          description: p.description || '',
        })));
      } else {
        setError(productsResponse.message || 'Failed to load products');
      }

      // Fetch services
      const servicesResponse = await apiClient.get<Service[]>('/business/services');
      if (servicesResponse.success && Array.isArray(servicesResponse.data)) {
        // Transform API data to match Service interface (convert snake_case to camelCase)
        const transformedServices: Service[] = (servicesResponse.data || []).map((s: any) => ({
          id: s.id,
          name: s.name,
          description: s.description || "",
          price: parseFloat(s.price) || 0,
          category: s.category || "",
          images: Array.isArray(s.images) ? s.images : [],
          durationMinutes: parseInt(s.duration_minutes) || 60,
          maxParticipants: parseInt(s.max_participants) || 1,
          locationType: s.location_type || 'onsite',
          requiresStaff: s.requires_staff || false,
          isApproved: s.is_approved || false,
          createdAt: s.created_at,
          updatedAt: s.updated_at,
        }));
        setServices(transformedServices);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }

    // Fetch onboarding status for Square card (first-time users)
    try {
      const statusResponse = await apiClient.get('/business/onboarding-status');
      if (statusResponse.success && statusResponse.data) {
        setSquareConnected(statusResponse.data.squareConnected);
      }
    } catch {
      // Non-blocking
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchProducts();
  };

  const handleDelete = async () => {
    if (!deleteProduct) return;

    setDeleting(true);
    try {
      const response = await apiClient.delete(`/products/${deleteProduct.id}`);
      if (response.success) {
        setProducts((prev) => prev.filter((p) => p.id !== deleteProduct.id));
        setDeleteProduct(null);
        Alert.alert('Success', 'Product deleted successfully');
      } else {
        Alert.alert('Error', response.message || 'Failed to delete product');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to delete product');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteService = async () => {
    if (!deleteService) return;

    setDeleting(true);
    try {
      const response = await apiClient.delete(`/services/${deleteService.id}`);
      if (response.success) {
        setServices((prev) => prev.filter((s) => s.id !== deleteService.id));
        setDeleteService(null);
        Alert.alert('Success', 'Service deleted successfully');
      } else {
        Alert.alert('Error', response.message || 'Failed to delete service');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to delete service');
    } finally {
      setDeleting(false);
    }
  };

  const approvedCount = products.filter((p) => p.isApproved).length + services.filter((s) => s.isApproved).length;
  const pendingCount = products.filter((p) => !p.isApproved).length + services.filter((s) => !s.isApproved).length;
  const totalItems = products.length + services.length;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Your Products</Text>
          <Text style={styles.subtitle}>Manage your product catalog</Text>
        </View>
        <View style={styles.createButtons}>
          <TouchableOpacity
            style={[styles.createButton, styles.createServiceButton]}
            onPress={() => setCreateServiceModalOpen(true)}
          >
            <Ionicons name="calendar" size={16} color={Colors.primary} />
            <Text style={styles.createServiceButtonText}>Service</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.createButton}
            onPress={() => setCreateModalOpen(true)}
          >
            <Ionicons name="add" size={16} color={Colors.primaryForeground} />
            <Text style={styles.createButtonText}>Product</Text>
          </TouchableOpacity>
        </View>
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Stats */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <View style={styles.statHeader}>
            <Text style={styles.statTitle}>Total Items</Text>
            <Ionicons name="cube" size={20} color={Colors.mutedForeground} />
          </View>
          <Text style={styles.statValue}>{totalItems}</Text>
          <Text style={styles.statSubtext}>Products & Services</Text>
        </View>
        <View style={styles.statCard}>
          <View style={styles.statHeader}>
            <Text style={styles.statTitle}>Approved</Text>
            <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
          </View>
          <Text style={[styles.statValue, { color: Colors.success }]}>{approvedCount}</Text>
          <Text style={styles.statSubtext}>Visible to customers</Text>
        </View>
        <View style={styles.statCard}>
          <View style={styles.statHeader}>
            <Text style={styles.statTitle}>Pending</Text>
            <Ionicons name="time" size={20} color={Colors.warning} />
          </View>
          <Text style={[styles.statValue, { color: Colors.warning }]}>{pendingCount}</Text>
          <Text style={styles.statSubtext}>Awaiting approval</Text>
        </View>
      </View>

      {/* Square Integration - show for first-time users (no products yet) */}
      {totalItems === 0 && (
        <View style={styles.squareCard}>
          <View style={styles.squareCardHeader}>
            <Ionicons name="card" size={24} color={Colors.primary} />
            <Text style={styles.squareCardTitle}>Square Integration</Text>
          </View>
          <Text style={styles.squareCardDescription}>
            Connect your Square POS to sync inventory automatically when you add products. You can also add products manually below.
          </Text>
          {squareConnected ? (
            <View style={styles.squareConnectedRow}>
              <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
              <Text style={styles.squareConnectedText}>Square connected – stock will sync for linked products</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.squareButton}
              onPress={() => router.push('/business-tabs/settings/square')}
            >
              <Text style={styles.squareButtonText}>Connect Square</Text>
              <Ionicons name="arrow-forward" size={20} color={Colors.primaryForeground} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Products List */}
      <View style={styles.productsSection}>
        {totalItems === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="cube-outline" size={64} color={Colors.mutedForeground} />
            <Text style={styles.emptyTitle}>No items yet</Text>
            <Text style={styles.emptyText}>Create your first product or service to get started</Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => setCreateModalOpen(true)}
            >
              <Text style={styles.emptyButtonText}>Create Product</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {products.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Products</Text>
                {products.map((product) => (
                  <View key={product.id} style={styles.productCard}>
                    <Image source={{ uri: product.image }} style={styles.productImage} />
                    <View style={styles.productInfo}>
                      <View style={styles.productHeader}>
                        <View style={styles.productTitleRow}>
                          <Text style={styles.productName} numberOfLines={2}>
                            {product.name}
                          </Text>
                          <View style={[
                            styles.statusBadge,
                            { backgroundColor: product.isApproved ? Colors.success + '20' : Colors.warning + '20' }
                          ]}>
                            <Text style={[
                              styles.statusText,
                              { color: product.isApproved ? Colors.success : Colors.warning }
                            ]}>
                              {product.isApproved ? 'Approved' : 'Pending'}
                            </Text>
                          </View>
                        </View>
                      </View>
                      <Text style={styles.productCategory}>{product.category}</Text>
                      <View style={styles.productDetails}>
                        <Text style={styles.productDetail}>Stock: {product.stock}</Text>
                        <Text style={styles.productDetail}>£{product.price.toFixed(2)}</Text>
                      </View>
                      <View style={styles.productActions}>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => {
                            setEditProduct(product);
                            setCreateModalOpen(true);
                          }}
                        >
                          <Ionicons name="create" size={18} color={Colors.primary} />
                          <Text style={styles.actionButtonText}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionButton, styles.deleteButton]}
                          onPress={() => {
                            setDeleteProduct(product);
                            Alert.alert(
                              'Delete Product',
                              `Are you sure you want to delete "${product.name}"?`,
                              [
                                { text: 'Cancel', style: 'cancel' },
                                { text: 'Delete', style: 'destructive', onPress: handleDelete },
                              ]
                            );
                          }}
                        >
                          <Ionicons name="trash" size={18} color={Colors.destructive} />
                          <Text style={[styles.actionButtonText, { color: Colors.destructive }]}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ))}
              </>
            )}
            {services.length > 0 && (
              <>
                <Text style={[styles.sectionTitle, { marginTop: products.length > 0 ? Spacing.lg : 0 }]}>Services</Text>
                {services.map((service) => (
                  <View key={service.id} style={styles.productCard}>
                    <Image 
                      source={{ uri: (Array.isArray(service.images) && service.images[0]) || 'https://via.placeholder.com/300' }} 
                      style={styles.productImage} 
                    />
                    <View style={styles.productInfo}>
                      <View style={styles.productHeader}>
                        <View style={styles.productTitleRow}>
                          <Text style={styles.productName} numberOfLines={2}>
                            {service.name}
                          </Text>
                          <View style={[
                            styles.statusBadge,
                            { backgroundColor: service.isApproved ? Colors.success + '20' : Colors.warning + '20' }
                          ]}>
                            <Text style={[
                              styles.statusText,
                              { color: service.isApproved ? Colors.success : Colors.warning }
                            ]}>
                              {service.isApproved ? 'Approved' : 'Pending'}
                            </Text>
                          </View>
                        </View>
                      </View>
                      <Text style={styles.productCategory}>{service.category}</Text>
                      <View style={styles.productDetails}>
                        <Text style={styles.productDetail}>{service.durationMinutes} min</Text>
                        <Text style={styles.productDetail}>£{Number(service.price || 0).toFixed(2)}</Text>
                      </View>
                      <View style={styles.productDetails}>
                        <Text style={styles.productDetail}>
                          {service.locationType === 'onsite' ? 'On-site' : 
                           service.locationType === 'customer_address' ? 'At Customer' : 'Online'}
                        </Text>
                        {service.maxParticipants > 1 && (
                          <Text style={styles.productDetail}>Max: {service.maxParticipants}</Text>
                        )}
                      </View>
                      <View style={styles.productActions}>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => {
                            setEditService(service);
                            setEditServiceModalOpen(true);
                          }}
                        >
                          <Ionicons name="create" size={18} color={Colors.primary} />
                          <Text style={styles.actionButtonText}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionButton, styles.deleteButton]}
                          onPress={() => {
                            setDeleteService(service);
                            Alert.alert(
                              'Delete Service',
                              `Are you sure you want to delete "${service.name}"?`,
                              [
                                { text: 'Cancel', style: 'cancel', onPress: () => setDeleteService(null) },
                                { text: 'Delete', style: 'destructive', onPress: handleDeleteService },
                              ]
                            );
                          }}
                        >
                          <Ionicons name="trash" size={18} color={Colors.destructive} />
                          <Text style={[styles.actionButtonText, { color: Colors.destructive }]}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ))}
              </>
            )}
          </>
        )}
      </View>

      <CreateProductModal
        visible={createModalOpen}
        onClose={() => {
          setCreateModalOpen(false);
          setEditProduct(null);
        }}
        onSuccess={() => {
          fetchProducts();
          setEditProduct(null);
        }}
        product={editProduct}
      />

      <CreateServiceModal
        visible={createServiceModalOpen}
        onClose={() => setCreateServiceModalOpen(false)}
        onSuccess={() => {
          fetchProducts();
          setCreateServiceModalOpen(false);
        }}
      />

      <CreateServiceModal
        visible={editServiceModalOpen}
        onClose={() => {
          setEditServiceModalOpen(false);
          setEditService(null);
        }}
        onSuccess={() => {
          fetchProducts();
          setEditServiceModalOpen(false);
          setEditService(null);
        }}
        service={editService ? {
          id: editService.id,
          name: editService.name,
          description: editService.description,
          price: editService.price,
          category: editService.category,
          images: editService.images,
          duration_minutes: editService.durationMinutes,
          max_participants: editService.maxParticipants,
          requires_staff: editService.requiresStaff,
          location_type: editService.locationType as 'onsite' | 'customer_address' | 'online',
        } : null}
      />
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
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
  createButtons: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  createButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
  },
  createServiceButton: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  createServiceButtonText: {
    color: Colors.primary,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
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
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  statCard: {
    width: '47%',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  statTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.mutedForeground,
  },
  statValue: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  statSubtext: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
  },
  productsSection: {
    padding: Spacing.md,
  },
  squareCard: {
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  squareCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  squareCardTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  squareCardDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.md,
  },
  squareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  squareButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  squareConnectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  squareConnectedText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.success,
  },
  sectionTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.md,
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
    marginBottom: Spacing.lg,
  },
  emptyButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  emptyButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  productCard: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  productImage: {
    width: 100,
    height: 100,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.muted,
    marginRight: Spacing.md,
  },
  productInfo: {
    flex: 1,
  },
  productHeader: {
    marginBottom: Spacing.xs,
  },
  productTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.xs,
  },
  productName: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    flex: 1,
    marginRight: Spacing.sm,
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  statusText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
  },
  productCategory: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.sm,
  },
  productDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  productDetail: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
  },
  productActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.xs,
  },
  deleteButton: {
    borderColor: Colors.destructive + '40',
  },
  actionButtonText: {
    fontSize: Typography.sizes.sm,
    color: Colors.primary,
    fontWeight: Typography.weights.medium,
  },
});

