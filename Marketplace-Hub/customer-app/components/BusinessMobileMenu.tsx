import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
  Animated,
} from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { useAuth } from '@/contexts/AuthContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTour } from '@/contexts/TourContext';

interface BusinessMobileMenuProps {
  visible: boolean;
  onClose: () => void;
}

export default function BusinessMobileMenu({ visible, onClose }: BusinessMobileMenuProps) {
  const router = useRouter();
  const segments = useSegments();
  const { logout } = useAuth();
  const insets = useSafeAreaInsets();
  const slideAnim = React.useRef(new Animated.Value(300)).current;
  const { TourGuideZone } = useTour();

  React.useEffect(() => {
    if (visible) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: 300,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  const getCurrentPath = () => {
    const segs = segments as string[];
    if (segs.length === 0) return '';
    return '/' + segs.join('/');
  };

  const isActive = (path: string) => {
    const currentPath = getCurrentPath();
    return currentPath?.startsWith(path);
  };

  const handleNavigate = (path: string) => {
    router.push(path as any);
    onClose();
  };

  const handleLogout = async () => {
    onClose();
    await logout();
    router.replace('/login-select');
  };

  const menuItems = [
    {
      label: 'Overview',
      icon: 'grid',
      path: '/business-tabs/dashboard',
      tourZone: undefined,
    },
    {
      label: 'Products',
      icon: 'bag',
      path: '/business-tabs/products',
      tourZone: 3,
      tourText: 'Add your products here. The more products you list, the more customers can discover you.',
    },
    {
      label: 'Orders',
      icon: 'receipt',
      path: '/business-tabs/orders',
      tourZone: undefined,
    },
    {
      label: 'Availability',
      icon: 'calendar',
      path: '/business-tabs/availability',
      tourZone: undefined,
    },
    {
      label: 'QR Scanner',
      icon: 'qr-code',
      path: '/business-tabs/qr-scanner',
      tourZone: undefined,
    },
    {
      label: 'Posts',
      icon: 'document-text',
      path: '/business-tabs/posts',
      tourZone: undefined,
    },
    {
      label: 'Payouts',
      icon: 'wallet',
      path: '/business-tabs/payouts',
      tourZone: 4,
      tourText: 'Set up Stripe to receive instant payouts when customers pick up orders.',
    },
    {
      label: 'Settings',
      icon: 'settings',
      path: '/business-tabs/settings',
      tourZone: 1,
      tourText: 'First, complete your business profile so customers can find you and your shop can be approved.',
    },
    {
      label: 'Notifications',
      icon: 'notifications-outline',
      path: '/notifications',
      tourZone: undefined,
    },
    {
      label: 'Back to Store',
      icon: 'storefront',
      path: '/tabs',
      isDivider: true,
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <Animated.View
              style={[
                styles.menuContainer,
                {
                  transform: [{ translateX: slideAnim }],
                  paddingTop: insets.top,
                },
              ]}
            >
              <View style={styles.header}>
                <Text style={styles.headerTitle}>Menu</Text>
                <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                  <Ionicons name="close" size={24} color={Colors.foreground} />
                </TouchableOpacity>
              </View>

              <ScrollView 
                style={styles.menuContent}
                contentContainerStyle={styles.menuContentContainer}
              >
                {menuItems.map((item, index) => {
                  const active = isActive(item.path);
                  
                  if (item.isDivider && index > 0) {
                    return (
                      <View key={`divider-${index}`} style={styles.divider} />
                    );
                  }

                  const menuItemContent = (
                    <TouchableOpacity
                      key={item.path || index}
                      style={[
                        styles.menuItem,
                        active && styles.menuItemActive,
                      ]}
                      onPress={() => handleNavigate(item.path)}
                    >
                      <Ionicons
                        name={item.icon as any}
                        size={24}
                        color={active ? Colors.primary : Colors.foreground}
                      />
                      <Text
                        style={[
                          styles.menuItemText,
                          active && styles.menuItemTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                      {active && (
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={Colors.primary}
                        />
                      )}
                    </TouchableOpacity>
                  );

                  if (item.tourZone && item.tourText) {
                    return (
                      <TourGuideZone
                        key={item.path || `tour-${index}`}
                        zone={item.tourZone}
                        text={item.tourText}
                        shape="rectangle"
                      >
                        {menuItemContent}
                      </TourGuideZone>
                    );
                  }

                  return menuItemContent;
                })}
              </ScrollView>

              <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
                <View style={styles.divider} />
                <TouchableOpacity
                  style={styles.logoutButton}
                  onPress={handleLogout}
                  activeOpacity={0.7}
                >
                  <Ionicons name="log-out-outline" size={24} color={Colors.destructive} />
                  <Text style={styles.logoutButtonText}>Logout</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
  },
  menuContainer: {
    backgroundColor: Colors.card,
    width: '75%',
    maxWidth: 320,
    flex: 1,
    borderTopLeftRadius: BorderRadius.xl,
    borderBottomLeftRadius: BorderRadius.xl,
    shadowColor: '#000',
    shadowOffset: { width: -2, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  closeButton: {
    padding: Spacing.xs,
  },
  menuContent: {
    flex: 1,
  },
  menuContentContainer: {
    paddingVertical: Spacing.sm,
    paddingBottom: Spacing.xl,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
    backgroundColor: Colors.card,
  },
  menuItemActive: {
    backgroundColor: Colors.primary + '10',
  },
  menuItemText: {
    flex: 1,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    fontWeight: Typography.weights.medium,
  },
  menuItemTextActive: {
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
  footer: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    marginTop: 'auto',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xs,
  },
  logoutButtonText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.destructive,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.xs,
  },
});

