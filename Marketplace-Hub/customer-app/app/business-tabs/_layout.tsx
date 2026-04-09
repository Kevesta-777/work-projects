import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing } from '@/constants/colors';
import { useAuth } from '@/contexts/AuthContext';
import { useEffect } from 'react';
import BusinessMobileMenu from '@/components/BusinessMobileMenu';
import type { Href } from 'expo-router';
import { TourProvider } from '@/contexts/TourContext';

export default function BusinessTabLayout() {
  const { isBusiness } = useAuth();
  const router = useRouter();
  const [menuVisible, setMenuVisible] = useState(false);

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login' as Href);
    }
  }, [isBusiness]);

  if (!isBusiness) {
    return null;
  }

  return (
    <TourProvider>
      <Stack
        screenOptions={({ navigation }) => ({
          headerShown: true,
          headerStyle: {
            backgroundColor: Colors.background,
          },
          headerTintColor: Colors.foreground,
          headerBackTitle: '',
          headerLeft: () => {
            if (navigation.canGoBack()) {
              return (
                <TouchableOpacity
                  onPress={() => navigation.goBack()}
                  style={{ marginLeft: Spacing.md }}
                >
                  <Ionicons name="chevron-back" size={24} color={Colors.foreground} />
                </TouchableOpacity>
              );
            }
            return null;
          },
          headerRight: () => (
            <TouchableOpacity
              onPress={() => setMenuVisible(true)}
              style={{ marginRight: Spacing.md }}
            >
              <Ionicons name="menu" size={24} color={Colors.foreground} />
            </TouchableOpacity>
          ),
        })}
      >
      <Stack.Screen
        name="dashboard"
        options={{
          title: 'Overview',
        }}
      />
      <Stack.Screen
        name="products"
        options={{
          title: 'Products',
        }}
      />
      <Stack.Screen
        name="qr-scanner"
        options={{
          title: 'QR Code Scanner',
      }}
      />
      <Stack.Screen
        name="orders"
        options={{
          title: 'Orders',
        }}
      />
      <Stack.Screen
        name="settings"
        options={{
          title: 'Settings',
        }}
      />
      <Stack.Screen
        name="posts"
        options={{
          title: 'Posts',
        }}
      />
      <Stack.Screen
        name="payouts"
        options={{
          title: 'Payouts',
        }}
      />
      <Stack.Screen
        name="availability"
        options={{
          title: 'Availability',
        }}
      />
      <Stack.Screen
        name="orders/[id]"
        options={{
          title: 'Order Details',
        }}
      />
      <Stack.Screen
        name="settings/square"
        options={{
          title: 'Square Settings',
        }}
      />
      <Stack.Screen
        name="settings/shopify"
        options={{
          title: 'Shopify Settings',
        }}
      />
      </Stack>
      <BusinessMobileMenu
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
      />
    </TourProvider>
  );
}

