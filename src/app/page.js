import Link from 'next/link';
import { defaultStore } from '@/lib/serverStore';
import { formatINR } from '@/lib/formatters';
import Hero3D from '@/components/Hero3D';
import FeaturedProducts from '@/components/FeaturedProducts';
import ProductGallery from '@/components/ProductGallery';
import StorySection from '@/components/StorySection';
import ContactForm from '@/components/ContactForm';
import NewsletterSection from '@/components/NewsletterSection';
import { ShieldIcon } from '@/components/Icons';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { products } = await defaultStore.getPublicState();
  const spotlight = products.find((p) => p.featured) || products[0] || null;

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'JewelryStore',
        '@id': `${SITE_URL}/#organization`,
        name: 'SUVARNA Heritage Jewels',
        url: SITE_URL,
        image: `${SITE_URL}/images/kundan-haar.jpg`,
        telephone: '+91-141-256-8910',
        priceRange: '₹₹₹₹',
        address: {
          '@type': 'PostalAddress',
          streetAddress: '48 Johari Bazaar Road, Bapu Bazaar',
          addressLocality: 'Jaipur',
          addressRegion: 'RJ',
          postalCode: '302003',
          addressCountry: 'IN',
        },
        sameAs: [],
      },
      {
        '@type': 'ItemList',
        name: 'SUVARNA Signature Collection',
        itemListElement: products.slice(0, 12).map((product, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'Product',
            name: product.name,
            sku: product.sku,
            category: product.category,
            image: product.image?.startsWith('http')
              ? product.image
              : `${SITE_URL}${product.image}`,
            description: product.description,
            brand: {
              '@type': 'Brand',
              name: 'SUVARNA',
            },
            offers: {
              '@type': 'Offer',
              priceCurrency: 'INR',
              price: product.price,
              availability:
                product.stock > 0
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
            },
          },
        })),
      },
    ],
  };

  return (
    <div className="bg-luxury-black min-h-screen relative isolate">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
      />
      <Hero3D />
      {/* Hero Section */}
      <section className="relative z-10 min-h-[88dvh] flex items-end pt-32 pb-16 md:pb-24 px-4 md:px-8 overflow-hidden">

        <div className="relative z-20 max-w-7xl mx-auto w-full grid lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-7 space-y-6 animate-fade-in">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 border border-gold-500/40 bg-luxury-surface/80 text-gold-300 text-[11px] uppercase tracking-[0.2em] rounded-sm">
              <ShieldIcon className="w-3.5 h-3.5 text-emerald-heritage" />
              <span>Jaipur &amp; Mumbai · Since 1958</span>
            </div>

            <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl text-luxury-ivory leading-[1.06] tracking-tight">
              Timeless <span className="gold-text">Indian Royal</span> Craftsmanship
            </h1>

            <p className="text-sm sm:text-base text-luxury-muted max-w-xl leading-relaxed">
              Discover heirloom 22K BIS 916 hallmarked Kundan haars, uncut Bikaneri Polki, Kumbakonam Temple Nakshi jhumkas, and reverse Meenakari bridal suites.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <Link href="#collections" className="luxury-button">
                Explore Collections
              </Link>
              <Link href="#consultation" className="luxury-outline-button">
                Book Bridal Consultation
              </Link>
            </div>
          </div>

          {spotlight && (
            <div className="lg:col-span-5 hidden sm:block">
              <Link
                href={`/products/${spotlight.id}`}
                className="block luxury-card p-5 rounded-sm max-w-sm ml-auto space-y-3 hover:border-gold-400/60 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={spotlight.image}
                    alt={`${spotlight.name} spotlight`}
                    width={96}
                    height={96}
                    fetchPriority="high"
                    className="w-20 h-20 object-cover rounded-sm shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-gold-400">
                      Bridal Edition Spotlight
                    </p>
                    <p className="font-serif text-lg text-luxury-ivory truncate">
                      {spotlight.name}
                    </p>
                    <p className="text-xs text-luxury-muted tabular-nums">
                      {spotlight.purity} · {spotlight.weightGrams}g · {formatINR(spotlight.price)}
                    </p>
                  </div>
                </div>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Editorial Brand Manifesto */}
      <section className="relative z-10 py-20 px-4 md:px-8 border-y border-luxury-border/70 bg-luxury-surface/92">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <p className="font-serif text-xl md:text-3xl text-luxury-ivory leading-relaxed">
            “True Indian ornament is never merely worn—it carries blessings, lineage, and the quiet brilliance of five hundred years of royal atelier mastery.”
          </p>
          <p className="text-xs uppercase tracking-[0.2em] text-gold-400">
            Featured In · Vogue India · Harper&apos;s Bazaar Bride · Architectural Digest · Verve
          </p>
        </div>
      </section>

      <div className="relative z-10">
        <FeaturedProducts />
        <ProductGallery />
        <StorySection />
        <ContactForm />
        <NewsletterSection />
      </div>
    </div>
  );
}
