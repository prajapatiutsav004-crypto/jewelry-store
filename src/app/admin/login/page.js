import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/adminSession';
import { defaultStore } from '@/lib/serverStore';
import AdminLoginForm from '@/components/admin/AdminLoginForm';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Curator Sign In | SUVARNA Heritage Jewels',
  description: 'Authenticated access for Suvarna Atelier inventory, bullion rates, and client orders.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session) {
    const admin = await defaultStore.getAdminById(session.adminId);
    if (admin) redirect('/admin');
  }

  const isDevMode = process.env.NODE_ENV !== 'production';
  const defaultAdmin = isDevMode
    ? await defaultStore.verifyAdminCredentials('admin@suvarna-jewels.in', 'Suvarna@1958')
    : null;
  return <AdminLoginForm showLocalHint={Boolean(defaultAdmin)} />;
}
