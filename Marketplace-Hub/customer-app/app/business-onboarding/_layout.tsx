import { Stack } from 'expo-router';
import { Colors } from '@/constants/colors';

export default function BusinessOnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: Colors.background,
        },
        headerTintColor: Colors.foreground,
        headerTitleStyle: {
          fontWeight: 'bold',
        },
        headerBackTitle: 'Back',
      }}
    >
      <Stack.Screen 
        name="index" 
        options={{
          title: 'Welcome to Localito',
          headerLeft: () => null, // Prevent going back
        }} 
      />
      <Stack.Screen 
        name="square" 
        options={{
          title: 'Square Integration',
        }} 
      />
      <Stack.Screen 
        name="products" 
        options={{
          title: 'Add Products',
        }} 
      />
      <Stack.Screen 
        name="payouts" 
        options={{
          title: 'Set Up Payouts',
        }} 
      />
    </Stack>
  );
}
