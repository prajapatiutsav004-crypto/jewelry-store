import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/adminSession';
import { defaultStore } from '@/lib/serverStore';
import AdminConsole from '@/components/admin/AdminConsole';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Atelier Admin | SUVARNA Heritage Jewels',
  description: 'Manage jewelry vault inventory, client orders, daily gold bullion rates, and bridal consultations.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect('/admin/login');
  }
  const adminUser = await defaultStore.getAdminById(session.adminId);
  if (!adminUser) {
    redirect('/admin/login');
  }

  const initialData = await defaultStore.getState();
  return <AdminConsole initialData={initialData} adminUser={adminUser} />;
}
