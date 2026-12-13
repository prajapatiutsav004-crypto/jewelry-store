import { requireAdminSession } from '@/lib/adminSession';
import { defaultStore } from '@/lib/serverStore';
import { handleApiError, parseJsonBody } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    await requireAdminSession();
    const { id } = await params;
    const body = await parseJsonBody(request);
    const order = await defaultStore.updateOrderStatus(id, body?.status);
    return Response.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
