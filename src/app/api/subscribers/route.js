import { requireAdminSession } from '@/lib/adminSession';
import { paginateArray, parsePaginationParams } from '@/lib/pagination';
import { enforceRateLimit, publicWriteRateLimiter } from '@/lib/rateLimit';
import { defaultStore } from '@/lib/serverStore';
import { handleApiError, parseJsonBody } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await requireAdminSession();
    const subscribers = await defaultStore.listSubscribers();
    const paging = parsePaginationParams(request.url, { defaultLimit: 15 });
    if (!paging.enabled) {
      return Response.json({ subscribers });
    }
    const { items, pagination } = paginateArray(subscribers, paging.page, paging.limit);
    return Response.json({ subscribers: items, pagination });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request) {
  try {
    enforceRateLimit(request, publicWriteRateLimiter, 'subscribers');
    const body = await parseJsonBody(request);
    const subscriber = await defaultStore.addSubscriber(body?.email);
    return Response.json({ subscriber }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
