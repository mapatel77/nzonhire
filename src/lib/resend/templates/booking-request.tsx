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

interface BookingRequestEmailProps {
  booking: {
    id: string;
    starts_at: Date;
    ends_at: Date;
    total_cents: number;
    message: string | null;
  };
  listing: {
    title: string;
  };
  renter: {
    name: string;
  };
  viewBookingUrl: string;
}

export function BookingRequestEmail({
  booking,
  listing,
  renter,
  viewBookingUrl,
}: BookingRequestEmailProps) {
  const formatDate = (date: Date) => format(date, 'EEEE, d MMMM yyyy');
  const formatCurrency = (cents: number) => `$${(cents / 100).toFixed(2)} NZD`;

  return (
    <Html>
      <Head />
      <Preview>New booking request for {listing.title}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>New Booking Request</Heading>

          <Section style={styles.section}>
            <Text style={styles.text}>
              You have received a new booking request from <strong>{renter.name}</strong> for your listing.
            </Text>

            <Section style={styles.listingSection}>
              <Text style={styles.listingTitle}>{listing.title}</Text>
            </Section>

            <Section style={styles.detailsSection}>
              <Text style={styles.detailLabel}>Dates:</Text>
              <Text style={styles.detailValue}>
                {formatDate(booking.starts_at)} - {formatDate(booking.ends_at)}
              </Text>

              <Text style={styles.detailLabel}>Total Amount:</Text>
              <Text style={styles.detailValue}>{formatCurrency(booking.total_cents)}</Text>

              {booking.message && (
                <>
                  <Text style={styles.detailLabel}>Message from renter:</Text>
                  <Text style={styles.message}>{booking.message}</Text>
                </>
              )}
            </Section>

            <Section style={styles.buttonSection}>
              <Button href={viewBookingUrl} style={styles.button}>
                View Booking Request
              </Button>
            </Section>
          </Section>

          <Hr style={styles.hr} />

          <Section style={styles.footer}>
            <Text style={styles.footerText}>
              Please respond to this booking request as soon as possible. If you do not respond within 24 hours, the request will be automatically cancelled.
            </Text>
            <Text style={styles.footerText}>
              <Link href={viewBookingUrl}>{viewBookingUrl}</Link>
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
  text: {
    color: '#4a4a4a',
    fontSize: '16px',
    lineHeight: '24px',
    marginBottom: '16px',
  },
  listingSection: {
    backgroundColor: '#f8f9fa',
    borderRadius: '6px',
    padding: '20px',
    marginBottom: '24px',
  },
  listingTitle: {
    color: '#1a1a1a',
    fontSize: '18px',
    fontWeight: '600' as const,
    margin: '0',
  },
  detailsSection: {
    marginBottom: '24px',
  },
  detailLabel: {
    color: '#6b7280',
    fontSize: '12px',
    fontWeight: '600' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
    marginBottom: '4px',
    marginTop: '16px',
  },
  detailValue: {
    color: '#1a1a1a',
    fontSize: '16px',
    margin: '0',
  },
  message: {
    color: '#4a4a4a',
    fontSize: '14px',
    lineHeight: '22px',
    fontStyle: 'italic',
    backgroundColor: '#f8f9fa',
    padding: '12px',
    borderRadius: '6px',
    margin: '8px 0 0 0',
  },
  buttonSection: {
    textAlign: 'center' as const,
    marginTop: '32px',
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