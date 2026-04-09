import { View, Text, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { ScrollViewToTop } from '@/components/ScrollViewToTop';

export default function PrivacyPage() {
  const router = useRouter();

  const openEmail = (email: string) => {
    Linking.openURL(`mailto:${email}`);
  };

  const openURL = (url: string) => {
    Linking.openURL(url);
  };

  return (
    <View style={styles.container}>
      <ScrollViewToTop style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.introSection}>
          <Text style={styles.pageTitle}>Privacy Policy</Text>
          <Text style={styles.introText}>
            This page is a mobile version of the official{' '}
            <Text style={styles.bold}>"Privacy Policy Localito Marketplace Ltd"</Text>{' '}
            document. For any discrepancies, the signed document takes precedence.
          </Text>
          <Text style={styles.lastUpdated}>Last Updated: November 4, 2025</Text>
        </View>

        <Section title="1. Introduction">
          <Text style={styles.paragraph}>
            Localito Marketplace Ltd. ("we", "us") respects your privacy. This Privacy Policy
            explains how we process personal data under the UK General Data Protection Regulation
            ("UK GDPR") and the Data Protection Act 2018. We act as the data controller for the
            personal data described in this Policy.
          </Text>
          <Text style={styles.paragraph}>
            <Text style={styles.bold}>Who We Are:</Text> Localito Marketplace Ltd, 3rd Floor, 82
            King Street, Manchester M2 4WQ. For data protection queries, you can contact our Data
            Protection Officer (DPO) at{' '}
            <Text style={styles.link} onPress={() => openEmail('admin@localito.com')}>
              admin@localito.com
            </Text>
            .
          </Text>
        </Section>

        <Section title="2. Data We Collect">
          <BulletPoint
            label="Identity and Contact Data:"
            text="Name, email address, phone number and postal address (for example, when you create an account or complete checkout)."
          />
          <BulletPoint
            label="Transaction Data:"
            text="Order details (such as items purchased, amounts, dates) and limited payment information. Payments are processed by our payment provider (currently Stripe or equivalent) and we do not store full card details."
          />
          <BulletPoint
            label="Technical Data:"
            text="IP address, device information, browser type, and usage data collected through cookies and analytics tools."
          />
          <BulletPoint
            label="Profile Data:"
            text="Your reviews, saved preferences, and other information you choose to share with us in your account."
          />
        </Section>

        <Section title="3. How We Collect Your Data">
          <BulletPoint
            label="Directly from you:"
            text="For example, when you fill in forms, create an account, place an order, or contact us."
          />
          <View style={styles.bulletPointContainer}>
            <Text style={styles.bulletPoint}>
              <Text style={styles.bold}>Automatically:</Text> Through cookies and similar
              technologies when you use the Platform. For more detail, see our{' '}
              <Text style={styles.link} onPress={() => router.push('/cookies')}>
                Cookie Policy
              </Text>
              .
            </Text>
          </View>
          <BulletPoint
            label="From third parties:"
            text="For example, from Businesses in relation to order status or pickup confirmation."
          />
        </Section>

        <Section title="4. How We Use Your Data (Legal Basis)">
          <BulletPoint
            label="To fulfil your orders (Contract – Art. 6(1)(b) UK GDPR):"
            text="processing payments, providing order confirmations, and coordinating in-store pickup with Businesses."
          />
          <BulletPoint
            label="To improve and operate our Platform (Legitimate Interests – Art. 6(1)(f) UK GDPR):"
            text="for analytics, troubleshooting, service improvement, fraud prevention, and platform security."
          />
          <BulletPoint
            label="For marketing (Consent – Art. 6(1)(a) UK GDPR):"
            text="sending you marketing communications by email or similar channels when you have opted in. You may opt out at any time by using the unsubscribe link or contacting us."
          />
          <BulletPoint
            label="To comply with legal obligations (Art. 6(1)(c) UK GDPR):"
            text="for tax, accounting, regulatory reporting, and to manage disputes or legal claims."
          />
        </Section>

        <Section title="5. Sharing Your Data">
          <BulletPoint
            label="With Businesses:"
            text="We share necessary order details (such as items, name and pickup information) so that Businesses can prepare and hand over your order."
          />
          <BulletPoint
            label="With processors:"
            text="Carefully selected service providers who process data on our behalf, such as payment providers (including Stripe) and analytics providers (such as Google Analytics). These processors are bound by data protection obligations and act only on our instructions."
          />
          <BulletPoint
            label="With authorities:"
            text="Where required by law, for example to comply with regulatory requests, court orders, or to protect our rights or those of others."
          />
          <Text style={styles.paragraph}>
            We <Text style={styles.bold}>do not sell</Text> your personal data.
          </Text>
        </Section>

        <Section title="6. Cookies and Tracking">
          <Text style={styles.paragraph}>
            We use essential cookies that are necessary for the Platform to function, as well as
            analytics cookies with your consent. You can manage or disable cookies through your
            browser settings and our on-site cookie controls (where provided), although doing so
            may affect certain features.
          </Text>
        </Section>

        <Section title="7. Data Retention">
          <Text style={styles.paragraph}>
            We retain personal data only for as long as necessary for the purposes described in
            this Policy or as required by law. In particular:
          </Text>
          <BulletPoint
            label="Transaction data:"
            text="Normally kept for six (6) years to comply with tax and accounting requirements."
          />
          <BulletPoint
            label="Marketing data:"
            text="Retained until you withdraw your consent or opt out of receiving marketing communications."
          />
          <Text style={styles.paragraph}>
            We will also delete or anonymise data upon valid request, where this is not in conflict
            with our legal obligations or legitimate interests (for example, in relation to ongoing
            disputes).
          </Text>
        </Section>

        <Section title="8. Security">
          <Text style={styles.paragraph}>
            We use appropriate technical and organisational measures to protect your personal data,
            including encryption, access controls, and secure hosting. However, no system can be
            guaranteed to be 100% secure, and you acknowledge that the transmission of information
            over the internet always carries some risk.
          </Text>
        </Section>

        <Section title="9. International Transfers">
          <Text style={styles.paragraph}>
            Some of our service providers may be located outside the UK or the European Economic
            Area (EEA), including in the US or EU. In such cases, we ensure that appropriate
            safeguards are in place, such as the UK-approved International Data Transfer Addendum
            or Standard Contractual Clauses. You can contact us for more information about these
            safeguards.
          </Text>
        </Section>

        <Section title="10. Your Rights under UK GDPR">
          <Text style={styles.paragraph}>
            Under UK data protection law, you have a number of rights in relation to your personal
            data, including the right to:
          </Text>
          <Text style={styles.bulletPoint}>• Access a copy of the personal data we hold about you.</Text>
          <Text style={styles.bulletPoint}>• Request correction of inaccurate or incomplete data.</Text>
          <Text style={styles.bulletPoint}>• Request erasure of your data in certain circumstances.</Text>
          <Text style={styles.bulletPoint}>• Request restriction of processing in certain circumstances.</Text>
          <Text style={styles.bulletPoint}>
            • Request portability of your data to another controller where technically feasible.
          </Text>
          <Text style={styles.bulletPoint}>
            • Object to processing based on our legitimate interests, including profiling.
          </Text>
          <Text style={styles.bulletPoint}>
            • Withdraw consent at any time where processing is based on consent (for example,
            marketing).
          </Text>
          <Text style={styles.paragraph}>
            You also have the right to lodge a complaint with the UK Information Commissioner's
            Office (ICO) at{' '}
            <Text style={styles.link} onPress={() => openURL('https://ico.org.uk')}>
              ico.org.uk
            </Text>{' '}
            or by calling 0303 123 1113, if you believe your rights have been infringed.
          </Text>
          <Text style={styles.paragraph}>
            To exercise any of these rights, please contact us at{' '}
            <Text style={styles.link} onPress={() => openEmail('admin@localito.com')}>
              admin@localito.com
            </Text>
            . We will respond within one month, or notify you if an extension is required in
            complex cases.
          </Text>
        </Section>

        <Section title="11. Children's Privacy">
          <Text style={styles.paragraph}>
            Our Platform is not intended for use by individuals under the age of 18. We do not
            knowingly collect personal data relating to children. If you believe that a child has
            provided us with personal data, please contact us so that we can take appropriate steps
            to delete such information.
          </Text>
        </Section>

        <Section title="12. Changes to This Policy">
          <Text style={styles.paragraph}>
            We may update this Privacy Policy from time to time to reflect changes in our
            practices, legal requirements, or the operation of the Platform. We will post the
            updated Policy on this page and, where appropriate, notify you of any significant
            changes (for example by email or prominent notice on the Platform).
          </Text>
          <Text style={styles.paragraph}>
            If you have any questions about this Policy or how we process your data, please contact
            us at{' '}
            <Text style={styles.link} onPress={() => openEmail('admin@localito.com')}>
              admin@localito.com
            </Text>
            .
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

function BulletPoint({ label, text }: { label: string; text: string }) {
  return (
    <View style={styles.bulletPointContainer}>
      <Text style={styles.bulletPoint}>
        <Text style={styles.bold}>{label}</Text> {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.card,
  },
  backButton: {
    padding: Spacing.xs,
  },
  headerTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  placeholder: {
    width: 40,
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
  bold: {
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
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
  bulletPointContainer: {
    marginBottom: Spacing.sm,
    paddingLeft: Spacing.sm,
  },
  bulletPoint: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    lineHeight: 20,
  },
  link: {
    color: Colors.primary,
    textDecorationLine: 'underline',
  },
});

