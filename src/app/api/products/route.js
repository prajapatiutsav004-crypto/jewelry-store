import { requireAdminSession } from '@/lib/adminSession';
import { paginateArray, parsePaginationParams } from '@/lib/pagination';
import { defaultStore } from '@/lib/serverStore';
import { handleApiError, parseJsonBody } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    let products = await defaultStore.listProducts();
    const urlObj = new URL(request.url);
    const category = urlObj.searchParams.get('category')?.trim();
    const purity = urlObj.searchParams.get('purity')?.trim();
    const query = urlObj.searchParams.get('q')?.trim().toLowerCase();

    if (category && category !== 'All') {
      products = products.filter((p) => p.category === category);
    }
    if (purity && purity !== 'All') {
      products = products.filter((p) => p.purity === purity);
    }
    if (query) {
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.craft.toLowerCase().includes(query) ||
          p.category.toLowerCase().includes(query)
      );
    }

    const paging = parsePaginationParams(request.url, { defaultLimit: 8 });
    if (!paging.enabled) {
      return Response.json({ products });
    }
    const { items, pagination } = paginateArray(products, paging.page, paging.limit);
    return Response.json({ products: items, pagination });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request) {
  try {
    await requireAdminSession();
    const body = await parseJsonBody(request);
    const product = await defaultStore.createProduct(body);
    return Response.json({ product }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
