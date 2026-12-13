import { requireAdminSession } from '@/lib/adminSession';
import { defaultStore } from '@/lib/serverStore';
import { handleApiError } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const scope = new URL(request.url).searchParams.get('scope');
    if (scope === 'admin') {
      await requireAdminSession();
      const state = await defaultStore.getState();
      return Response.json(state);
    }
    const publicState = await defaultStore.getPublicState();
    return Response.json(publicState);
  } catch (err) {
    return handleApiError(err);
  }
}
