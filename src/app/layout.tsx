import type { Metadata } from 'next';
import { Outfit, Playfair_Display } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';

const outfit = Outfit({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-outfit',
  weight: ['400', '500', '600', '700', '800'],
});

const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-playfair',
  weight: ['700', '800', '900'],
});

export const metadata: Metadata = {
  title: {
    default: 'NZ OnHire — Hire Anything, Anyone, Any Place in New Zealand',
    template: '%s | NZ OnHire',
  },
  description:
    "New Zealand's marketplace for hiring items, services, and venues. Browse thousands of listings near you.",
  keywords: ['hire', 'rent', 'New Zealand', 'tools', 'equipment', 'venue', 'service'],
  openGraph: {
    type: 'website',
    locale: 'en_NZ',
    siteName: 'NZ OnHire',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-NZ" className={`${outfit.variable} ${playfairDisplay.variable}`}>
      <body className="min-h-screen bg-background text-foreground antialiased font-sans">
        {children}
        <Toaster />
      </body>
    </html>
  );
}