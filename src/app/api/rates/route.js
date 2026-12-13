import { requireAdminSession } from '@/lib/adminSession';
import { defaultStore } from '@/lib/serverStore';
import { handleApiError, parseJsonBody } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const state = await defaultStore.getPublicState();
    return Response.json({ rates: state.rates });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request) {
  try {
    await requireAdminSession();
    const body = await parseJsonBody(request);
    const rates = await defaultStore.updateRates(body, {
      repriceCatalog: Boolean(body?.repriceCatalog),
    });
    return Response.json({ rates });
  } catch (err) {
    return handleApiError(err);
  }
}
