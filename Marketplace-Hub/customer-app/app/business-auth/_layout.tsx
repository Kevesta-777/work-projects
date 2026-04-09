import { Stack } from 'expo-router';
import { Colors } from '@/constants/colors';

export default function BusinessAuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerTitle: '',
        headerBackVisible: false,
        headerShadowVisible: false,
        headerTransparent: true,
        headerTintColor: Colors.background,
        headerStyle: {
          backgroundColor: Colors.background,
        },
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="reset-password" />
    </Stack>
  );
}
