import './globals.css';
import { defaultStore } from '@/lib/serverStore';
import { StoreProvider } from '@/context/StoreContext';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ShoppingBag from '@/components/ShoppingBag';
import WishlistDrawer from '@/components/WishlistDrawer';
import ProductQuickView from '@/components/ProductQuickView';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const dynamic = 'force-dynamic';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'SUVARNA | Royal Indian Heritage & Bridal Jewelry',
  description:
    'Handcrafted 22K BIS 916 hallmarked Kundan, Polki, Meenakari, and South Indian Temple jewelry from our Jaipur & Mumbai ateliers.',
  keywords: [
    'Indian bridal jewelry',
    '22K BIS 916 gold',
    'Kundan Polki necklace',
    'Jaipur Jadau jewelry',
    'Kumbakonam temple jhumka',
    'Meenakari kangan',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'SUVARNA | Royal Indian Heritage & Bridal Jewelry',
    description:
      'Discover heirloom 22K BIS 916 hallmarked Kundan haars, uncut Bikaneri Polki, Temple Nakshi jhumkas, and Meenakari bridal suites.',
    url: '/',
    siteName: 'SUVARNA Heritage Jewels',
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: '/images/kundan-haar.jpg',
        width: 1024,
        height: 1024,
        alt: 'Maharani Panna Kundan Haar by SUVARNA Jaipur & Mumbai',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SUVARNA | Royal Indian Heritage & Bridal Jewelry',
    description:
      'Handcrafted 22K BIS 916 Kundan, Polki, Meenakari, and Temple gold heirloom jewelry.',
    images: ['/images/kundan-haar.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
    },
  },
};

export const viewport = {
  themeColor: '#fcf9f2',
};

export default async function RootLayout({ children }) {
  const state = await defaultStore.getPublicState();

  return (
    <html lang="en" className="scroll-smooth">
      <body className="bg-luxury-black min-h-screen text-luxury-ivory antialiased">
        <StoreProvider initialProducts={state.products} initialRates={state.rates}>
          <a href="#main-content" className="skip-link visually-hidden">
            Skip to main content
          </a>
          <Header />
          <main id="main-content" tabIndex={-1}>
            {children}
          </main>
          <Footer />
          {/* Top-layer drawers & modals live outside <header> to avoid stacking/height clipping */}
          <ShoppingBag />
          <WishlistDrawer />
          <ProductQuickView />
        </StoreProvider>
      </body>
    </html>
  );
}
