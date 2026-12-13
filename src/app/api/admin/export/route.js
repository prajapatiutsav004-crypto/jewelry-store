import { requireAdminSession } from '@/lib/adminSession';
import { handleApiError } from '@/lib/apiResponse';
import { defaultStore } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

function escapeCsvCell(value) {
  let str = String(value ?? '');
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers, rows) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

export async function GET(request) {
  try {
    await requireAdminSession();
    const type = new URL(request.url).searchParams.get('type') || 'orders';
    const state = await defaultStore.getState();

    let csv = '';
    let filename = `suvarna-${type}.csv`;

    if (type === 'orders') {
      csv = toCsv(
        ['Order ID', 'Patron', 'Phone', 'Email', 'Status', 'Payment Method', 'Payment Status', 'Total (INR)', 'Items', 'Created At'],
        state.orders.map((o) => [
          o.id,
          o.customerName,
          o.phone,
          o.email,
          o.status,
          o.paymentMethod,
          o.paymentStatus,
          o.totals?.total || 0,
          (o.items || []).map((i) => `${i.name} (${i.size}) x${i.quantity}`).join('; '),
          o.createdAt,
        ])
      );
    } else if (type === 'inventory') {
      csv = toCsv(
        ['ID', 'SKU', 'Name', 'Category', 'Craft', 'Purity', 'Weight (g)', 'Price (INR)', 'Stock', 'Status', 'Featured'],
        state.products.map((p) => [
          p.id,
          p.sku,
          p.name,
          p.category,
          p.craft,
          p.purity,
          p.weightGrams,
          p.price,
          p.stock,
          p.status,
          p.featured ? 'Yes' : 'No',
        ])
      );
    } else if (type === 'consultations') {
      csv = toCsv(
        ['ID', 'Name', 'Email', 'Phone', 'Atelier', 'Occasion', 'Preferred Date', 'Status', 'Message', 'Created At'],
        state.consultations.map((c) => [
          c.id,
          c.name,
          c.email,
          c.phone,
          c.atelier,
          c.occasion,
          c.preferredDate,
          c.status,
          c.message,
          c.createdAt,
        ])
      );
    } else if (type === 'subscribers') {
      csv = toCsv(
        ['Email', 'Subscribed At'],
        state.subscribers.map((s) => [s.email, s.subscribedAt])
      );
    } else {
      const err = new Error('Unsupported export type.');
      err.status = 400;
      throw err;
    }

    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
