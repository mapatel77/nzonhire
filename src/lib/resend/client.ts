import { Resend } from 'resend';

let resendClient: Resend | null = null;

export function getResend(): Resend {
  if (resendClient) return resendClient;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('Missing RESEND_API_KEY env var');

  resendClient = new Resend(apiKey);
  return resendClient;
}

/** Default from address for all transactional emails */
export function getFromAddress(): string {
  return process.env.RESEND_FROM_EMAIL || 'noreply@yourdomain.co.nz';
}