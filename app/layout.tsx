import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AI Traffic Gravity — Open-Source AI Bot & Referral Attribution',
  description:
    'Open-source edge-native AI bot observability, verified referral attribution, and agentic policy control plane.',
  openGraph: {
    title: 'AI Traffic Gravity — Open-Source AI Bot & Referral Attribution',
    description:
      'Open-source edge-native AI bot observability, verified referral attribution, and agentic policy control plane.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AI Traffic Gravity — Open-Source AI Bot & Referral Attribution',
    description:
      'Open-source edge-native AI bot observability, verified referral attribution, and agentic policy control plane.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100 antialiased"
      >
        {children}
      </body>
    </html>
  );
}
