import { defaultStore } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export default async function sitemap() {
  const staticRoutes = ['', '/orders', '/shipping-returns', '/privacy', '/terms'];
  const entries = staticRoutes.map((route, idx) => ({
    url: `${SITE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: idx === 0 ? 'daily' : 'monthly',
    priority: idx === 0 ? 1 : 0.6,
  }));

  try {
    const products = await defaultStore.listProducts();
    for (const p of products) {
      entries.push({
        url: `${SITE_URL}/products/${p.id}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } catch {
    // Fallback to static routes if store unavailable during build
  }

  return entries;
}
