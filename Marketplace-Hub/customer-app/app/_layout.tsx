import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import 'react-native-reanimated';
import { AuthProvider } from '@/contexts/AuthContext';
import { useColorScheme } from 'react-native';
import { Colors, Spacing } from '@/constants/colors';
import CustomBottomNav from '@/components/CustomBottomNav';
import NotificationSetup from '@/components/NotificationSetup';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api';
// Conditionally import StripeProvider to avoid errors if native module isn't available
let StripeProvider: any = null;
try {
  const stripeModule = require('@stripe/stripe-react-native');
  StripeProvider = stripeModule.StripeProvider;
} catch (error) {
  console.warn('Stripe React Native module not available. Native checkout will be disabled.');
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [stripePublishableKey, setStripePublishableKey] = useState<string | null>(null);

  useEffect(() => {
    // Load Stripe publishable key on app start
    const loadStripeKey = async () => {
      try {
        const response = await apiClient.get<{ publishableKey: string }>('/stripe/publishable-key');
        if (response.success && response.data) {
          setStripePublishableKey(response.data.publishableKey);
        }
      } catch (err) {
        console.error('Failed to load Stripe publishable key:', err);
      }
    };
    loadStripeKey();
  }, []);

  const AppContent = () => (
    <AuthProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <NotificationSetup />
        <View style={styles.container}>
          <Stack>
            <Stack.Screen name="index" options={{headerShown: false}}/>
            <Stack.Screen name="welcome" options={{headerShown: false}}/>
            <Stack.Screen name="login-select" options={{headerShown: false}}/>
            <Stack.Screen name="tabs" options={{headerShown: false}}/>
            <Stack.Screen name="auth" options={{headerShown: false}}/>
            <Stack.Screen name="business-auth" options={{headerShown: false}}/>
            <Stack.Screen name="business-tabs" options={{headerShown: false}}/>
            <Stack.Screen name="product/[id]"
              options={({navigation}) => ({
                headerShown: true,
                title: 'Product Details',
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
            />
            <Stack.Screen name="service/[id]"
              options={({navigation}) => ({
                headerShown: true,
                title: 'Service Details',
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
            />
            <Stack.Screen name="business/[businessId]"
              options={({navigation}) => ({
                headerShown: true,
                title: 'Business Profile',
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
            />
            <Stack.Screen name="checkout"
                options={({navigation}) => ({
                title: 'Checkout',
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
            />
            <Stack.Screen name="order/[id]"
              options={({navigation}) => ({
                headerShown: true,
                title: 'Order Details',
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
            />
            <Stack.Screen name="wishlist"   
              options={({navigation}) => ({
                    title: 'Wishlist',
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
            />
            <Stack.Screen name="points"
                  options={({navigation}) => ({
                    headerShown: true,
                    title: 'Points',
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
            />
            <Stack.Screen name="notifications"
              options={({ navigation }) => ({
                title: 'Notifications',
                headerShown: true,
                headerStyle: { backgroundColor: Colors.background },
                headerTintColor: Colors.foreground,
                headerBackTitle: '',
                headerLeft: () => {
                  if (navigation.canGoBack()) {
                    return (
                      <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginLeft: Spacing.md }}>
                        <Ionicons name="chevron-back" size={24} color={Colors.foreground} />
                      </TouchableOpacity>
                    );
                  }
                  return null;
                },
              })}
            />
            <Stack.Screen name="messages"
                  options={({navigation}) => ({
                    title: 'Messages',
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
            />

            <Stack.Screen name="privacy"
                             options={({navigation}) => ({
                              title: 'Privacy Policy',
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
            />
            <Stack.Screen name="terms"
              options={({ navigation }) => ({
                title: 'Terms & Conditions',
                headerShown: true,
                headerStyle: { backgroundColor: Colors.background },
                headerTintColor: Colors.foreground,
                headerBackTitle: '',
                headerLeft: () => {
                  if (navigation.canGoBack()) {
                    return (
                      <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginLeft: Spacing.md }}>
                        <Ionicons name="chevron-back" size={24} color={Colors.foreground} />
                      </TouchableOpacity>
                    );
                  }
                  return null;
                },
              })}
            />
            <Stack.Screen name="cookies"
              options={({ navigation }) => ({
                title: 'Cookie Policy',
                headerShown: true,
                headerStyle: { backgroundColor: Colors.background },
                headerTintColor: Colors.foreground,
                headerBackTitle: '',
                headerLeft: () => {
                  if (navigation.canGoBack()) {
                    return (
                      <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginLeft: Spacing.md }}>
                        <Ionicons name="chevron-back" size={24} color={Colors.foreground} />
                      </TouchableOpacity>
                    );
                  }
                  return null;
                },
              })}
            />
          </Stack>
          <CustomBottomNav />
        </View>
        <StatusBar style="auto" />
      </ThemeProvider>
    </AuthProvider>
  );

  // Wrap with StripeProvider if available and key is loaded
  if (StripeProvider && stripePublishableKey) {
    return (
      <StripeProvider publishableKey={stripePublishableKey}>
        <AppContent />
      </StripeProvider>
    );
  }

  // Otherwise render without StripeProvider
  return <AppContent />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
});

