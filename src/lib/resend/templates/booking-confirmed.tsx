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

interface BookingConfirmedEmailProps {
  booking: {
    id: string;
    starts_at: Date;
    ends_at: Date;
    total_cents: number;
    status: string;
  };
  listing: {
    title: string;
  };
  renter: {
    name: string;
  };
  viewBookingUrl: string;
}

export function BookingConfirmedEmail({
  booking,
  listing,
  renter,
  viewBookingUrl,
}: BookingConfirmedEmailProps) {
  const formatDate = (date: Date) => format(date, 'EEEE, d MMMM yyyy');
  const formatCurrency = (cents: number) => `$${(cents / 100).toFixed(2)} NZD`;

  return (
    <Html>
      <Head />
      <Preview>Your booking has been confirmed - {listing.title}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Booking Confirmed!</Heading>

          <Section style={styles.section}>
            <Text style={styles.greeting}>Hi {renter.name},</Text>
            <Text style={styles.text}>
              Great news! Your booking request has been confirmed by the lister.
            </Text>

            <Section style={styles.listingSection}>
              <Text style={styles.listingTitle}>{listing.title}</Text>
            </Section>

            <Section style={styles.detailsSection}>
              <Text style={styles.detailLabel}>Booking ID:</Text>
              <Text style={styles.detailValue}>{booking.id.slice(0, 8).toUpperCase()}</Text>

              <Text style={styles.detailLabel}>Dates:</Text>
              <Text style={styles.detailValue}>
                {formatDate(booking.starts_at)} - {formatDate(booking.ends_at)}
              </Text>

              <Text style={styles.detailLabel}>Total Amount:</Text>
              <Text style={styles.detailValue}>{formatCurrency(booking.total_cents)}</Text>

              <Text style={styles.detailLabel}>Status:</Text>
              <Text style={{...styles.detailValue, ...styles.statusBadge}}>
                Confirmed
              </Text>
            </Section>

            <Section style={styles.infoBox}>
              <Text style={styles.infoTitle}>What happens next?</Text>
              <Text style={styles.infoText}>
                The lister will have your equipment ready for pickup on {formatDate(booking.starts_at)}.
                Make sure to communicate with the lister if you have any questions or special requirements.
              </Text>
            </Section>

            <Section style={styles.buttonSection}>
              <Button href={viewBookingUrl} style={styles.button}>
                View Booking Details
              </Button>
            </Section>
          </Section>

          <Hr style={styles.hr} />

          <Section style={styles.footer}>
            <Text style={styles.footerTitle}>Important reminders:</Text>
            <ul style={styles.footerList}>
              <li>Review the cancellation policy before your dates</li>
              <li>Check the equipment carefully upon pickup</li>
              <li>Report any issues immediately through the platform</li>
              <li>Leave an honest review after your hire is complete</li>
            </ul>
            <Text style={styles.footerText}>
              Need help? Contact us at <Link href="mailto:support@nzonhire.co.nz">support@nzonhire.co.nz</Link>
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
    color: '#10b981',
    fontSize: '28px',
    fontWeight: '700' as const,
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
    marginBottom: '16px',
  },
  listingSection: {
    backgroundColor: '#ecfdf5',
    borderRadius: '6px',
    padding: '20px',
    marginBottom: '24px',
    borderLeft: '4px solid #10b981',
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
  statusBadge: {
    display: 'inline-block',
    backgroundColor: '#ecfdf5',
    color: '#10b981',
    padding: '4px 12px',
    borderRadius: '9999px',
    fontWeight: '600' as const,
    fontSize: '14px',
  },
  infoBox: {
    backgroundColor: '#f8f9fa',
    borderRadius: '6px',
    padding: '20px',
    marginBottom: '24px',
  },
  infoTitle: {
    color: '#1a1a1a',
    fontSize: '14px',
    fontWeight: '600' as const,
    margin: '0 0 8px 0',
  },
  infoText: {
    color: '#4a4a4a',
    fontSize: '14px',
    lineHeight: '22px',
    margin: '0',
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
  footerTitle: {
    color: '#1a1a1a',
    fontSize: '14px',
    fontWeight: '600' as const,
    marginBottom: '12px',
  },
  footerList: {
    color: '#6b7280',
    fontSize: '13px',
    lineHeight: '24px',
    paddingLeft: '20px',
    marginBottom: '16px',
  },
  footerText: {
    color: '#6b7280',
    fontSize: '12px',
    lineHeight: '20px',
    textAlign: 'center' as const,
    marginTop: '16px',
  },
};