import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { Colors } from '@/constants/colors';

export default function Index() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    // Wait until auth check is complete
    if (loading) return;

    // Navigate based on auth state
    if (user) {
      if (user.role === 'business') {
        router.replace('/business-tabs/dashboard');
      } else {
        router.replace('/tabs');
      }
    } else {
      // Not authenticated - show welcome/role selection
      router.replace('/welcome');
    }
  }, [user, loading, router]);

  // Always show loading while checking auth or navigating
  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
});