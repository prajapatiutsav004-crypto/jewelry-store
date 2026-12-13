import { notFound } from 'next/navigation';
import { defaultStore } from '@/lib/serverStore';
import ProductDetailClient from '@/components/ProductDetailClient';

export const dynamic = 'force-dynamic';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const products = await defaultStore.listProducts();
  const product = products.find((p) => p.id === id);
  if (!product) {
    return { title: 'Piece Not Found | SUVARNA Heritage Jewels' };
  }
  return {
    title: `${product.name} | SUVARNA Heritage Jewels`,
    description: `${product.craft} in ${product.purity} (${product.weightGrams}g). ${product.description}`,
    alternates: { canonical: `/products/${product.id}` },
    openGraph: {
      title: `${product.name} | SUVARNA Heritage Jewels`,
      description: product.description,
      images: product.images?.length ? [product.images[0]] : [product.image],
    },
  };
}

export default async function ProductDetailPage({ params }) {
  const { id } = await params;
  const products = await defaultStore.listProducts();
  const product = products.find((p) => p.id === id);
  if (!product) {
    notFound();
  }

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.sku,
    description: product.description,
    image: (product.images || [product.image]).map((img) =>
      img.startsWith('http') ? img : `${SITE_URL}${img}`
    ),
    brand: { '@type': 'Brand', name: 'SUVARNA Heritage Jewels' },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: product.price,
      availability:
        product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: `${SITE_URL}/products/${product.id}`,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <ProductDetailClient product={product} />
    </>
  );
}
