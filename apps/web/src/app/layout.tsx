import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Tögrög Wallet', template: '%s · Tögrög Wallet' },
  description: 'Send tögrög to anyone with an email or phone number.',
};

export const viewport: Viewport = { themeColor: '#101b33' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
