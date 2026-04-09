import { Stack } from 'expo-router';
import React from 'react';
import { Colors } from '@/constants/colors';
import { TouchableOpacity } from 'react-native';
import { Spacing } from '@/constants/colors';
import { Ionicons } from '@expo/vector-icons';
export default function TabLayout() {
  return (
    <Stack
      screenOptions={({navigation}) => ({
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
      })}
    >
      <Stack.Screen
        name="index"
        options={{
          title: 'Home',
        }}
      />
      <Stack.Screen
        name="search"
        options={{
          title: 'Search',
        }}
      />
      <Stack.Screen
        name="cart"
        options={{
          title: 'Cart',
        }}
      />
      <Stack.Screen
        name="orders"
        options={{
          title: 'My Orders',
        }}
      />
      <Stack.Screen
        name="profile"
        options={{
          title: 'Profile',
        }}
      />
    </Stack>
  );
}

