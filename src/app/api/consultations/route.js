import { requireAdminSession } from '@/lib/adminSession';
import { dispatchConciergeNotification } from '@/lib/notifications';
import { paginateArray, parsePaginationParams } from '@/lib/pagination';
import { enforceRateLimit, publicWriteRateLimiter } from '@/lib/rateLimit';
import { defaultStore } from '@/lib/serverStore';
import { handleApiError, parseJsonBody } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await requireAdminSession();
    let consultations = await defaultStore.listConsultations();
    const status = new URL(request.url).searchParams.get('status')?.trim();
    if (status && status !== 'All') {
      consultations = consultations.filter((c) => c.status === status);
    }
    const paging = parsePaginationParams(request.url, { defaultLimit: 10 });
    if (!paging.enabled) {
      return Response.json({ consultations });
    }
    const { items, pagination } = paginateArray(consultations, paging.page, paging.limit);
    return Response.json({ consultations: items, pagination });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request) {
  try {
    enforceRateLimit(request, publicWriteRateLimiter, 'consultations');
    const body = await parseJsonBody(request);
    const consultation = await defaultStore.createConsultation(body);
    void dispatchConciergeNotification('consultation.created', {
      consultationId: consultation.id,
      atelier: consultation.atelier,
      occasion: consultation.occasion,
    });
    return Response.json({ consultation }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
