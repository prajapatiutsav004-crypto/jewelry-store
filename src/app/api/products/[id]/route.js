import { requireAdminSession } from '@/lib/adminSession';
import { defaultStore } from '@/lib/serverStore';
import { handleApiError, parseJsonBody } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    await requireAdminSession();
    const { id } = await params;
    const body = await parseJsonBody(request);
    const product = await defaultStore.updateProduct(id, body);
    return Response.json({ product });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request, { params }) {
  try {
    await requireAdminSession();
    const { id } = await params;
    const result = await defaultStore.deleteProduct(id);
    return Response.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
