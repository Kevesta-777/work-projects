import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

interface RoleCardProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
}

function RoleCard({ icon, title, subtitle, onPress }: RoleCardProps) {
  return (
    <TouchableOpacity style={styles.roleCard} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.roleIconContainer}>
        <Ionicons name={icon} size={28} color={Colors.primary} />
      </View>
      <View style={styles.roleTextContainer}>
        <Text style={styles.roleTitle}>{title}</Text>
        <Text style={styles.roleSubtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={24} color={Colors.mutedForeground} />
    </TouchableOpacity>
  );
}

export default function WelcomeScreen() {
  const router = useRouter();

  const handleCustomerSignup = () => {
    router.push('/auth/signup');
  };

  const handleBusinessProducts = () => {
    router.push('/business-auth/signup?type=product');
  };

  const handleBusinessServices = () => {
    router.push('/business-auth/signup?type=service');
  };

  const handleSignIn = () => {
    router.push('/login-select');
  };

  const handleBrowseAsGuest = () => {
    router.push('/tabs');
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/images/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        {/* Header */}
        <Text style={styles.title}>Welcome to Localito</Text>
        <Text style={styles.subtitle}>
          Discover independent businesses in your city
        </Text>

        {/* Role Selection Cards */}
        <View style={styles.cardsContainer}>
          <RoleCard
            icon="bag-handle-outline"
            title="I'm a Customer"
            subtitle="Shop local products and book services"
            onPress={handleCustomerSignup}
          />

          <RoleCard
            icon="storefront-outline"
            title="I sell Products"
            subtitle="Retail, food and drink, handmade goods"
            onPress={handleBusinessProducts}
          />

          <RoleCard
            icon="briefcase-outline"
            title="I offer Services"
            subtitle="Cleaning, beauty, repairs, fitness"
            onPress={handleBusinessServices}
          />
        </View>

        {/* Sign In Link */}
        <TouchableOpacity style={styles.signInLink} onPress={handleSignIn}>
          <Text style={styles.signInText}>
            Already have an account? <Text style={styles.signInTextBold}>Sign In</Text>
          </Text>
        </TouchableOpacity>

        {/* Browse as Guest */}
        <TouchableOpacity style={styles.guestButton} onPress={handleBrowseAsGuest}>
          <Text style={styles.guestButtonText}>Browse as guest</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    padding: Spacing.md,
  },
  content: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  logo: {
    height: 80,
    width: '100%',
    maxWidth: 200,
  },
  title: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xl,
    textAlign: 'center',
  },
  cardsContainer: {
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  roleIconContainer: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  roleTextContainer: {
    flex: 1,
  },
  roleTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: 2,
  },
  roleSubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  signInLink: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  signInText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
  },
  signInTextBold: {
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
  guestButton: {
    marginTop: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  guestButtonText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  guestSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    textAlign: 'center',
    lineHeight: 18,
  },
});
