import { requireAdminSession } from '@/lib/adminSession';
import { handleApiError } from '@/lib/apiResponse';
import { dispatchConciergeNotification } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    await requireAdminSession();
    const result = await dispatchConciergeNotification('admin.test', {
      message: 'SUVARNA phone notifications are active and connected.',
    });
    if (!result.sent) {
      const err = new Error(
        result.reason === 'not_configured'
          ? 'No free alert channel configured (set NTFY_TOPIC, CONCIERGE_WEBHOOK_URL, or Telegram keys).'
          : 'Could not reach alert channel right now (check internet access or topic URL).'
      );
      err.status = result.reason === 'not_configured' ? 400 : 502;
      throw err;
    }
    return Response.json({ ok: true, provider: result.provider });
  } catch (err) {
    return handleApiError(err);
  }
}
