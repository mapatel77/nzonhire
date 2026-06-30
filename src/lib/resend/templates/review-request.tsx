import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components';
import { format } from 'date-fns';

interface ReviewRequestEmailProps {
  booking: {
    id: string;
    starts_at: Date;
    ends_at: Date;
  };
  listing: {
    title: string;
  };
  recipientName: string;
  direction: 'renter_to_lister' | 'lister_to_renter';
  reviewUrl: string;
}

export function ReviewRequestEmail({
  booking,
  listing,
  recipientName,
  direction,
  reviewUrl,
}: ReviewRequestEmailProps) {
  const formatDate = (date: Date) => format(date, 'MMMM d, yyyy');
  const isRenterReviewing = direction === 'renter_to_lister';

  return (
    <Html>
      <Head />
      <Preview>Share your experience - {listing.title}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>How was your hire?</Heading>

          <Section style={styles.section}>
            <Text style={styles.greeting}>Hi {recipientName},</Text>
            <Text style={styles.text}>
              {isRenterReviewing
                ? "We hope your hire went smoothly! We'd love to hear about your experience."
                : "Your equipment has been returned. We'd value your feedback on the hire."}
            </Text>

            <Section style={styles.listingSection}>
              <Text style={styles.listingTitle}>{listing.title}</Text>
              <Text style={styles.dates}>
                {formatDate(booking.starts_at)} - {formatDate(booking.ends_at)}
              </Text>
            </Section>

            <Section style={styles.infoBox}>
              <Text style={styles.infoTitle}>Why reviews matter:</Text>
              <ul style={styles.infoList}>
                <li>Help other hirers make informed decisions</li>
                <li>Build trust in the NZ OnHire community</li>
                <li>Recognise great service with honest feedback</li>
              </ul>
            </Section>

            <Section style={styles.ratingSection}>
              <Text style={styles.ratingPrompt}>
                How would you rate your experience?
              </Text>
              <Text style={styles.stars}>&#9733;&#9733;&#9733;&#9733;&#9733;</Text>
            </Section>

            <Section style={styles.buttonSection}>
              <Button href={reviewUrl} style={styles.button}>
                Write a Review
              </Button>
            </Section>
          </Section>

          <Hr style={styles.hr} />

          <Section style={styles.footer}>
            <Text style={styles.footerText}>
              Your review will be published once both parties have submitted their feedback.
              This helps maintain quality and trust on NZ OnHire.
            </Text>
            <Text style={styles.footerText}>
              <Link href={reviewUrl}>{reviewUrl}</Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

const styles = {
  body: {
    backgroundColor: '#f6f9fc',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  container: {
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    margin: '40px auto',
    padding: '40px',
    maxWidth: '600px',
    boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
  },
  heading: {
    color: '#1a1a1a',
    fontSize: '24px',
    fontWeight: '600' as const,
    marginBottom: '24px',
    textAlign: 'center' as const,
  },
  section: {
    marginBottom: '32px',
  },
  greeting: {
    color: '#1a1a1a',
    fontSize: '16px',
    fontWeight: '600' as const,
    marginBottom: '12px',
  },
  text: {
    color: '#4a4a4a',
    fontSize: '16px',
    lineHeight: '24px',
    marginBottom: '20px',
  },
  listingSection: {
    backgroundColor: '#f8f9fa',
    borderRadius: '6px',
    padding: '20px',
    marginBottom: '24px',
    textAlign: 'center' as const,
  },
  listingTitle: {
    color: '#1a1a1a',
    fontSize: '18px',
    fontWeight: '600' as const,
    margin: '0 0 8px 0',
  },
  dates: {
    color: '#6b7280',
    fontSize: '14px',
    margin: '0',
  },
  infoBox: {
    backgroundColor: '#fef3c7',
    borderRadius: '6px',
    padding: '20px',
    marginBottom: '24px',
  },
  infoTitle: {
    color: '#92400e',
    fontSize: '14px',
    fontWeight: '600' as const,
    margin: '0 0 12px 0',
  },
  infoList: {
    color: '#92400e',
    fontSize: '14px',
    lineHeight: '22px',
    paddingLeft: '20px',
    margin: '0',
  },
  ratingSection: {
    textAlign: 'center' as const,
    marginBottom: '32px',
    padding: '20px 0',
  },
  ratingPrompt: {
    color: '#4a4a4a',
    fontSize: '14px',
    marginBottom: '12px',
  },
  stars: {
    color: '#fbbf24',
    fontSize: '32px',
    letterSpacing: '8px',
    margin: '0',
  },
  buttonSection: {
    textAlign: 'center' as const,
  },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: '6px',
    color: '#ffffff',
    fontSize: '16px',
    fontWeight: '600' as const,
    padding: '12px 32px',
    textDecoration: 'none',
  },
  hr: {
    borderColor: '#e5e7eb',
    margin: '32px 0',
  },
  footer: {
    marginTop: '24px',
  },
  footerText: {
    color: '#6b7280',
    fontSize: '12px',
    lineHeight: '20px',
    textAlign: 'center' as const,
    marginBottom: '8px',
  },
};