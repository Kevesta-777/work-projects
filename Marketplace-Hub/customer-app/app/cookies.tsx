import { View, Text, StyleSheet, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Typography } from '@/constants/colors';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';

export default function CookiesPage() {
  const router = useRouter();

  const openURL = (url: string) => {
    Linking.openURL(url);
  };

  return (
    <View style={styles.container}>
      <ScrollViewToTop style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.introSection}>
          <Text style={styles.pageTitle}>Cookie Policy</Text>
          <Text style={styles.introText}>
            This policy explains how Localito Marketplace Ltd uses cookies and similar technologies on our Platform.
          </Text>
          <Text style={styles.lastUpdated}>Last Updated: January 26, 2026</Text>
        </View>

        <Section title="1. What Are Cookies?">
          <Text style={styles.paragraph}>
            Cookies are small text files that are placed on your device (computer, smartphone, or tablet) when you visit a website.
            They are widely used to make websites work more efficiently and provide information to website owners.
          </Text>
          <Text style={styles.paragraph}>
            Cookies can be "persistent" (remaining on your device until deleted or expired) or "session" cookies
            (deleted when you close your browser).
          </Text>
        </Section>

        <Section title="2. How We Use Cookies">
          <Text style={styles.paragraph}>
            Localito uses cookies to improve your experience on our Platform, understand how you use our services,
            and provide essential functionality. We use the following types of cookies:
          </Text>
        </Section>

        <Section title="3. Types of Cookies We Use">
          <Text style={styles.subsectionTitle}>3.1 Essential Cookies (Strictly Necessary)</Text>
          <Text style={styles.paragraph}>
            These cookies are necessary for the Platform to function and cannot be switched off. They are usually only set
            in response to actions you take, such as logging in, setting privacy preferences, or filling in forms.
          </Text>
          <Text style={styles.paragraph}>
            <Text style={styles.bold}>Examples:</Text> Authentication cookies to keep you logged in; session management cookies;
            security cookies to prevent fraud; load balancing cookies.
          </Text>
          <Text style={styles.paragraph}>
            <Text style={styles.bold}>Legal Basis:</Text> These cookies are necessary for the performance of our
            contract with you (providing the Platform services).
          </Text>

          <Text style={styles.subsectionTitle}>3.2 Analytics Cookies</Text>
          <Text style={styles.paragraph}>
            These cookies help us understand how visitors interact with our Platform by collecting and reporting information
            anonymously. We use Google Analytics. You can learn more at{' '}
            <Text style={styles.link} onPress={() => openURL('https://policies.google.com/technologies/partner-sites')}>
              policies.google.com/technologies/partner-sites
            </Text>.
          </Text>
          <Text style={styles.paragraph}>
            <Text style={styles.bold}>Legal Basis:</Text> Your consent, which you can withdraw at any time.
          </Text>

          <Text style={styles.subsectionTitle}>3.3 Functional Cookies</Text>
          <Text style={styles.paragraph}>
            These cookies enable enhanced functionality and personalization (e.g. language, region, display settings).
          </Text>

          <Text style={styles.subsectionTitle}>3.4 Payment Processing Cookies</Text>
          <Text style={styles.paragraph}>
            Our payment provider, Stripe, uses cookies to process payments securely and prevent fraud. Learn more at{' '}
            <Text style={styles.link} onPress={() => openURL('https://stripe.com/cookies-policy/legal')}>
              stripe.com/cookies-policy/legal
            </Text>.
          </Text>
        </Section>

        <Section title="4. Third-Party Cookies">
          <Text style={styles.paragraph}>
            Some cookies are set by third-party services (e.g. Google Analytics, Stripe). These third parties have their own
            privacy and cookie policies. We do not control these third-party cookies.
          </Text>
        </Section>

        <Section title="5. How to Manage Cookies">
          <Text style={styles.paragraph}>
            You can control cookies through your browser settings (block all, accept only first-party, delete when closing
            browser). Blocking or deleting cookies may affect Platform features.
          </Text>
          <Text style={styles.paragraph}>
            You can opt out of Google Analytics via the{' '}
            <Text style={styles.link} onPress={() => openURL('https://tools.google.com/dlpage/gaoptout')}>
              Google Analytics Opt-out Browser Add-on
            </Text>.
          </Text>
        </Section>

        <Section title="6. Do Not Track Signals">
          <Text style={styles.paragraph}>
            Our Platform does not currently respond to "Do Not Track" (DNT) signals; we respect your right to manage
            cookies through your browser settings.
          </Text>
        </Section>

        <Section title="7. Updates to This Cookie Policy">
          <Text style={styles.paragraph}>
            We may update this Cookie Policy from time to time. We will post the updated policy on this page and update
            the "Last Updated" date.
          </Text>
        </Section>

        <Section title="8. Contact Us">
          <Text style={styles.paragraph}>
            If you have any questions about this Cookie Policy, please contact us at{' '}
            <Text style={styles.link} onPress={() => Linking.openURL('mailto:admin@localito.com')}>
              admin@localito.com
            </Text>
            . Address: Localito Marketplace Ltd, 3rd Floor, 82 King Street, Manchester M2 4WQ, United Kingdom.
          </Text>
          <Text style={styles.paragraph}>
            For how we process your personal data, see our{' '}
            <Text style={styles.link} onPress={() => router.push('/privacy')}>
              Privacy Policy
            </Text>.
          </Text>
        </Section>
      </ScrollViewToTop>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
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
  subsectionTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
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
});
