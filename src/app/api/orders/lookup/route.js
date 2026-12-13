import { handleApiError, parseJsonBody } from '@/lib/apiResponse';
import { enforceRateLimit, orderLookupRateLimiter } from '@/lib/rateLimit';
import { defaultStore } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    enforceRateLimit(request, orderLookupRateLimiter);
    const body = await parseJsonBody(request);
    const order = await defaultStore.lookupOrder({
      orderId: body?.orderId,
      contact: body?.contact,
    });
    return Response.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
