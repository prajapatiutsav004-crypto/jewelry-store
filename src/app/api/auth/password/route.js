import { requireAdminSession } from '@/lib/adminSession';
import { handleApiError, parseJsonBody } from '@/lib/apiResponse';
import { defaultStore } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const session = await requireAdminSession();
    const body = await parseJsonBody(request);
    const currentPassword = String(body?.currentPassword || '');
    const newPassword = String(body?.newPassword || '');

    if (newPassword.length < 8) {
      const err = new Error('New password must be at least 8 characters long.');
      err.status = 400;
      throw err;
    }

    const verified = await defaultStore.verifyAdminCredentials(session.email, currentPassword);
    if (!verified) {
      const err = new Error('Current password is incorrect.');
      err.status = 403;
      throw err;
    }

    await defaultStore.updateAdminPassword(session.adminId, newPassword);
    return Response.json({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
