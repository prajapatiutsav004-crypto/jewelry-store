import { getAdminSession } from '@/lib/adminSession';
import { defaultStore } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return Response.json({ authenticated: false, admin: null });
  }
  const admin = await defaultStore.getAdminById(session.adminId);
  if (!admin) {
    return Response.json({ authenticated: false, admin: null });
  }
  return Response.json({ authenticated: true, admin });
}
