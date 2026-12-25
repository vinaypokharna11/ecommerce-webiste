import './globals.css';
import React, { Suspense } from 'react';
import { DM_Sans } from 'next/font/google';
import { CatalogProvider } from '@/context/CatalogContext';
import { AuthProvider } from '@/context/AuthContext';
import { StoreProvider } from '@/context/StoreContext';
import AuthModal from '@/components/common/AuthModal';
import SmoothScrollProvider from '@/components/layout/SmoothScrollProvider';
import GsapScrollAnimations from '@/components/layout/GsapScrollAnimations';
import NavigationProgressBar from '@/components/layout/NavigationProgressBar';
import { getCatalogBundle } from '@/lib/db';
import { getSiteBaseUrl } from '@/utils/productShare';

export const dynamic = 'force-dynamic';

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

export const metadata = {
  title: {
    default: 'Nakoda Imitation — Premium Shopping & Lifestyle',
    template: '%s | Nakoda Imitation',
  },
  description: 'Shop premium bags, jewelry, trolleys, gourmet papad, apparel, undergarments, electronics, and more with fast pan-India delivery and WhatsApp ordering.',
  keywords: ['online store', 'ecommerce', 'bags', 'jewelry', 'trolley bags', 'papad', 'undergarments', 'fashion', 'electronics', 'Vapi shopping', 'Gujarat shopping'],
  authors: [{ name: 'Nakoda Imitation' }],
  creator: 'Nakoda Imitation',
  metadataBase: new URL(getSiteBaseUrl()),
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.jpg', type: 'image/jpeg' },
    ],
    apple: '/favicon.jpg',
  },
  manifest: '/site.webmanifest',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#FFFFFF',
};

export default async function RootLayout({ children }) {
  let initialCatalog = null;
  try {
    const rawBundle = await getCatalogBundle();
    initialCatalog = rawBundle ? JSON.parse(JSON.stringify(rawBundle)) : null;
  } catch (error) {
    console.error('Failed to pre-fetch catalog in RootLayout:', error);
  }

  return (
    <html lang="en" className={dmSans.variable} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#FFFFFF" />
      </head>
      <body
        className="bg-[#FBFBFD] text-[#1D1D1F] font-sans antialiased selection:bg-[#0071E3] selection:text-white"
        suppressHydrationWarning
      >
        <SmoothScrollProvider>
          <AuthProvider>
            <CatalogProvider initialData={initialCatalog}>
              <StoreProvider>
                <GsapScrollAnimations>
                  <Suspense fallback={null}>
                    <NavigationProgressBar />
                  </Suspense>
                  {children}
                  <AuthModal />
                </GsapScrollAnimations>
              </StoreProvider>
            </CatalogProvider>
          </AuthProvider>
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
