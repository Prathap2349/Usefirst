import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Inter } from 'next/font/google';
import { headers } from 'next/headers';
import { AppStoreProvider } from '@/components/AppStoreProvider';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const bricolage = Bricolage_Grotesque({
  weight: ['600', '700', '800'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-editorial',
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://usefirst.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'UseFirst — AI suggests. Our engine checks.',
    template: '%s | UseFirst',
  },
  description:
    'Privacy-first Indian cooking assistant. AI suggests recipes, and our deterministic backend engine checks ingredients, quantities, diet, and allergies.',
  openGraph: {
    type: 'website',
    siteName: 'UseFirst',
    title: 'UseFirst — AI suggests. Our engine checks.',
    description:
      'Discover 2-serving Indian recipes checked against your actual pantry, dietary rules, and allergies.',
    images: [
      {
        url: '/images/hero-indian-kitchen.webp',
        width: 1400,
        height: 788,
        alt: 'Fresh Indian kitchen ingredients including tomatoes, onions, spinach, basmati rice, and spices',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'UseFirst — AI suggests. Our engine checks.',
    description:
      'Discover 2-serving Indian recipes checked against your actual pantry, dietary rules, and allergies.',
    images: ['/images/hero-indian-kitchen.webp'],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F7F3EA' },
    { media: '(prefers-color-scheme: dark)', color: '#131614' },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem('usefirst_theme_mode');var d=m==='dark'||((!m||m==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html
      lang="en"
      className={`${inter.variable} ${bricolage.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
      </head>
      <body className="min-h-screen antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[var(--primary-forest)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Skip to main content
        </a>
        <AppStoreProvider>{children}</AppStoreProvider>
      </body>
    </html>
  );
}
