import { View, Text, StyleSheet, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Typography } from '@/constants/colors';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';

const TERMS_URL = 'https://localito.com/terms';

export default function TermsPage() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <ScrollViewToTop style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.introSection}>
          <Text style={styles.pageTitle}>Terms and Conditions</Text>
          <Text style={styles.introText}>
            This page is the consolidated mobile version of the official{' '}
            <Text style={styles.bold}>Localito Marketplace Ltd Terms and Conditions</Text>.
            For any discrepancies, the signed or most recently published legal document provided by Localito takes precedence.
          </Text>
          <Text style={styles.lastUpdated}>Last Updated: January 26, 2026</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.paragraph}>
            This agreement governs your use of the Localito Platform (Website https://localito.com/ or the App).
            It is divided into: Part A (All Users), Part B (Goods and Service Providers), and Part C (Customers).
          </Text>
          <Text style={styles.paragraph}>
            The full Terms and Conditions document is lengthy. You can read the complete version on our website.
          </Text>
          <Text
            style={styles.linkBlock}
            onPress={() => Linking.openURL(TERMS_URL)}
          >
            View full Terms and Conditions at localito.com/terms
          </Text>
          <Text style={styles.paragraph}>
            You can also review key sections relevant to your role (for example, customers or goods and service providers) within that consolidated document.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact</Text>
          <Text style={styles.paragraph}>
            Localito Marketplace Ltd – company number 16959163 – registered office at 3rd Floor, 82 King Street, Manchester M2 4WQ.
            Contact:{' '}
            <Text style={styles.link} onPress={() => Linking.openURL('mailto:hello@localito.com')}>
              hello@localito.com
            </Text>.
          </Text>
        </View>
      </ScrollViewToTop>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: Spacing.md,
  },
  introSection: {
    marginBottom: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  pageTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
    marginBottom: Spacing.sm,
  },
  introText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    lineHeight: 20,
    marginBottom: Spacing.sm,
  },
  lastUpdated: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.md,
  },
  paragraph: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    lineHeight: 20,
    marginBottom: Spacing.sm,
  },
  bold: {
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  link: {
    color: Colors.primary,
    textDecorationLine: 'underline',
  },
  linkBlock: {
    fontSize: Typography.sizes.sm,
    color: Colors.primary,
    textDecorationLine: 'underline',
    marginBottom: Spacing.md,
    paddingVertical: Spacing.sm,
  },
});
