import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, Text, StyleSheet, Platform } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Spacing, Typography } from '@/constants/colors';
import { useAuth } from '@/contexts/AuthContext';
import { subscribeToUserChatRooms, type ChatRoom } from '@/services/chatService';

export default function CustomBottomNav() {
  const router = useRouter();
  const segments = useSegments();
  const { isAuthenticated, user, isBusiness } = useAuth();
  const insets = useSafeAreaInsets();
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasUnreadMessages, setHasUnreadMessages] = useState(false);

  // Hide navbar on auth/onboarding screens
  const firstSegment = (segments as string[])[0] || '';
  const hideNavbarScreens = ['welcome', 'login-select', 'auth', 'business-auth', 'business-onboarding'];
  const shouldHideNavbar = hideNavbarScreens.includes(firstSegment);

  // Subscribe to chat rooms to get unread count
  useEffect(() => {
    if (!isAuthenticated || !user) {
      setUnreadCount(0);
      setHasUnreadMessages(false);
      return;
    }

    const unsubscribe = subscribeToUserChatRooms(user.id, (rooms: ChatRoom[]) => {
      let totalUnread = 0;
      let hasUnread = false;

      rooms.forEach((room) => {
        const userUnread = room.unreadCount[user.id] || 0;
        if (userUnread > 0) {
          totalUnread += userUnread;
          hasUnread = true;
        }
      });

      setUnreadCount(totalUnread);
      setHasUnreadMessages(hasUnread);
    });

    return () => unsubscribe();
  }, [isAuthenticated, user]);

  const getCurrentPath = () => {
    const segs = segments as string[];
    if (segs.length === 0) return '/tabs';
    return '/' + segs.join('/');
  };

  const isActive = (path: string) => {
    const currentPath = getCurrentPath();
    const segs = segments as string[];
    const firstSegment = segs.length > 0 ? segs[0] : '';
    
    // Handle home tab (customer: tabs; business: business-tabs/dashboard)
    if (path === '/tabs') {
      if (isBusiness && isAuthenticated) {
        return firstSegment === 'business-tabs' && (segs[1] === 'dashboard' || segs.length === 1);
      }
      return currentPath === '/tabs' || 
             currentPath === '/tabs/index' || 
             (firstSegment === 'tabs' && segs.length === 1);
    }
    
    // Handle business tab - active when on business-auth or business-tabs routes
    if (path === '/business-auth/login') {
      return firstSegment === 'business-auth' || firstSegment === 'business-tabs';
    }
    
    // Handle messages tab
    if (path === '/messages') {
      return currentPath === '/messages' || currentPath?.startsWith('/messages');
    }
    
    // Handle profile tab - active when on profile or auth routes
    if (path === '/tabs/profile') {
      return currentPath?.startsWith('/tabs/profile') || 
             firstSegment === 'auth' ||
             firstSegment === 'business-auth';    
            }
    
    // Default: check if current path starts with the target path
    return currentPath?.startsWith(path);
  };

  // Get message icon state
  const getMessageIconState = () => {
    if (!isAuthenticated || !user) {
      return { icon: 'chatbubble-outline', color: Colors.mutedForeground, showBadge: false };
    }

    // Muted chat (gray) - for now, we don't have muted state, so skip this
    // if (isMuted) {
    //   return { icon: 'chatbubble-outline', color: Colors.mutedForeground, showBadge: false };
    // }

    // New message (with count) - show count badge when unreadCount > 0
    if (unreadCount > 0) {
      return { icon: 'chatbubble', color: Colors.primary, showBadge: true, count: unreadCount };
    }

    // No messages (normal)
    return { icon: 'chatbubble-outline', color: Colors.mutedForeground, showBadge: false };
  };

  const handleBusinessPress = () => {
    // If user is already logged in as business, go to dashboard
    if (isBusiness && isAuthenticated) {
      router.push('/business-tabs/dashboard');
    } else {
      // Otherwise, go to login page
      router.push('/business-auth/login');
    }
  };
  const handleRetailerPress = handleBusinessPress; // Legacy support

  // Don't render navbar on auth/onboarding screens
  if (shouldHideNavbar) {
    return null;
  }

  const navItems = [
    {
      label: 'Home',
      icon: 'grid',
      iconOutline: 'grid-outline',
      path: '/tabs',
      show: true,
    },
    {
      label: 'Search',
      icon: 'search',
      iconOutline: 'search-outline',
      path: '/tabs/search',
      show: true,
    },
    {
      label: 'Messages',
      icon: 'chatbubble',
      iconOutline: 'chatbubble-outline',
      path: '/messages',
      show: true,
      isMessages: true,
    },
    {
      label: 'Cart',
      icon: 'cart',
      iconOutline: 'cart-outline',
      path: '/tabs/cart',
      show: true,
    },
    {
      label: 'Profile',
      icon: 'person-circle',
      iconOutline: 'person-circle-outline',
      path: '/tabs/profile',
      show: true,
    },
  ];

  return (
    <View style={[styles.container, { paddingBottom: Spacing.md }]}>
      {navItems.map((item) => {
        if (!item.show) return null;

        const active = isActive(item.path);
        
        // Special handling for messages icon with states
        let iconName = active ? item.icon : item.iconOutline;
        let iconColor = active ? Colors.primary : Colors.mutedForeground;
        let showBadge = false;
        let badgeCount: number | null = null;

        if (item.isMessages) {
          const messageState = getMessageIconState();
          iconName = active ? 'chatbubble' : messageState.icon;
          iconColor = active ? Colors.primary : messageState.color;
          showBadge = messageState.showBadge;
          badgeCount = messageState.count || null;
        } else {
          iconName = active ? item.icon : item.iconOutline;
          iconColor = active ? Colors.primary : Colors.mutedForeground;
        }

        return (
          <TouchableOpacity
            key={item.path}
            style={styles.navItem}
            onPress={() => {
              if ('isAction' in item && item.isAction) {
                handleRetailerPress();
              } else if (item.path === '/tabs' && isBusiness && isAuthenticated) {
                router.push('/business-tabs/dashboard');
              } else {
                router.push(item.path as any);
              }
            }}
            activeOpacity={0.7}
          >
            <View style={styles.iconContainer}>
            <Ionicons
              name={iconName as any}
              size={24}
                color={iconColor}
              />
              {showBadge && (
                <>
                  {badgeCount !== null && badgeCount > 0 ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </Text>
                    </View>
                  ) : 
                    <View style={styles.dotBadge} />
                }
                </>
              )}
            </View>
            <Text
              style={[
                styles.navLabel,
                active && styles.navLabelActive,
              ]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingVertical: Spacing.sm,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.xs,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xs,
    gap: 4,
  },
  iconContainer: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -8,
    backgroundColor: Colors.destructive,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: Colors.card,
  },
  badgeText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
  dotBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.destructive,
    borderWidth: 2,
    borderColor: Colors.card,
  },
  navLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    fontWeight: Typography.weights.medium,
  },
  navLabelActive: {
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
});

