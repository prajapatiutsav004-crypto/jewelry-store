import { requireAdminSession } from '@/lib/adminSession';
import { defaultStore } from '@/lib/serverStore';
import { handleApiError, parseJsonBody } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    await requireAdminSession();
    const { id } = await params;
    const body = await parseJsonBody(request);
    const consultation = await defaultStore.updateConsultationStatus(id, body?.status);
    return Response.json({ consultation });
  } catch (err) {
    return handleApiError(err);
  }
}
