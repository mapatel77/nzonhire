import {
  Body,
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
import { format, addDays } from 'date-fns';

interface PayoutSentEmailProps {
  payout: {
    id: string;
    gross_cents: number;
    platform_fee_cents: number;
    net_cents: number;
    scheduled_for: string;
    paid_at?: string | null;
  };
  lister: {
    name: string;
  };
  booking: {
    id: string;
    title: string;
    starts_at: string;
    ends_at: string;
  };
}

export function PayoutSentEmail({
  payout,
  lister,
  booking,
}: PayoutSentEmailProps) {
  const formatCurrency = (cents: number) => `$${(cents / 100).toFixed(2)} NZD`;
  const scheduledDate = new Date(payout.scheduled_for);
  const formatDate = (date: Date) => format(date, 'EEEE, d MMMM yyyy');

  const isPaid = !!payout.paid_at;
  const paidAt = isPaid ? new Date(payout.paid_at!) : null;

  return (
    <Html>
      <Head />
      <Preview>
        {isPaid ? 'Payout sent!' : 'Upcoming payout'} - {booking.title}
      </Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>
            {isPaid ? 'Payout Sent!' : 'Payout Scheduled'}
          </Heading>

          <Section style={styles.section}>
            <Text style={styles.greeting}>Hi {lister.name},</Text>
            <Text style={styles.text}>
              {isPaid
                ? 'Great news! Your payout has been processed and sent to your linked bank account.'
                : 'Your payout has been scheduled and will be processed soon.'}
            </Text>

            <Section style={styles.summarySection}>
              <Text style={styles.sectionTitle}>Payout Summary</Text>

              <Section style={styles.row}>
                <Text style={styles.rowLabel}>Booking:</Text>
                <Text style={styles.rowValue}>{booking.title}</Text>
              </Section>

              <Section style={styles.row}>
                <Text style={styles.rowLabel}>Hiring Period:</Text>
                <Text style={styles.rowValue}>
                  {format(new Date(booking.starts_at), 'd MMM')} - {format(new Date(booking.ends_at), 'd MMM yyyy')}
                </Text>
              </Section>

              <Hr style={styles.divider} />

              <Section style={styles.row}>
                <Text style={styles.rowLabel}>Gross Amount:</Text>
                <Text style={styles.rowValue}>{formatCurrency(payout.gross_cents)}</Text>
              </Section>

              <Section style={styles.row}>
                <Text style={styles.rowLabel}>Platform Fee (10%):</Text>
                <Text style={{...styles.rowValue, ...styles.feeText}}>
                  -{formatCurrency(payout.platform_fee_cents)}
                </Text>
              </Section>

              <Hr style={styles.divider} />

              <Section style={{...styles.row, ...styles.totalRow}}>
                <Text style={styles.totalLabel}>Net Payout:</Text>
                <Text style={styles.totalValue}>{formatCurrency(payout.net_cents)}</Text>
              </Section>
            </Section>

            <Section style={isPaid ? styles.statusBoxPaid : styles.statusBoxPending}>
              <Text style={isPaid ? styles.statusTextPaid : styles.statusTextPending}>
                {isPaid
                  ? `Paid on ${formatDate(paidAt!)}`
                  : `Scheduled for ${formatDate(scheduledDate)}`}
              </Text>
            </Section>
          </Section>

          <Hr style={styles.hr} />

          <Section style={styles.footer}>
            <Text style={styles.footerTitle}>About your payout:</Text>
            <ul style={styles.footerList}>
              <li>Payouts are processed every {7} days based on your preference</li>
              <li>Funds typically arrive within 2-3 business days</li>
              <li>Check your Stripe dashboard for payout history</li>
            </ul>
            <Text style={styles.footerText}>
              Questions? Contact us at{' '}
              <Link href="mailto:support@nzonhire.co.nz">support@nzonhire.co.nz</Link>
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
    fontSize: '24px',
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
    marginBottom: '24px',
  },
  summarySection: {
    backgroundColor: '#f8f9fa',
    borderRadius: '8px',
    padding: '24px',
    marginBottom: '20px',
  },
  sectionTitle: {
    color: '#1a1a1a',
    fontSize: '14px',
    fontWeight: '700' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
    marginBottom: '16px',
  },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  rowLabel: {
    color: '#6b7280',
    fontSize: '14px',
    margin: '0',
  },
  rowValue: {
    color: '#1a1a1a',
    fontSize: '14px',
    fontWeight: '500' as const,
    margin: '0',
    textAlign: 'right' as const,
  },
  divider: {
    borderColor: '#e5e7eb',
    margin: '16px 0',
  },
  feeText: {
    color: '#dc2626',
  },
  totalRow: {
    marginTop: '8px',
  },
  totalLabel: {
    color: '#1a1a1a',
    fontSize: '16px',
    fontWeight: '700' as const,
    margin: '0',
  },
  totalValue: {
    color: '#10b981',
    fontSize: '20px',
    fontWeight: '700' as const,
    margin: '0',
    textAlign: 'right' as const,
  },
  statusBoxPaid: {
    backgroundColor: '#ecfdf5',
    borderRadius: '6px',
    padding: '12px 20px',
    textAlign: 'center' as const,
  },
  statusBoxPending: {
    backgroundColor: '#fef3c7',
    borderRadius: '6px',
    padding: '12px 20px',
    textAlign: 'center' as const,
  },
  statusTextPaid: {
    color: '#10b981',
    fontSize: '14px',
    fontWeight: '600' as const,
    margin: '0',
  },
  statusTextPending: {
    color: '#92400e',
    fontSize: '14px',
    fontWeight: '600' as const,
    margin: '0',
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