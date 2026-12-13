import { requireAdminSession } from '@/lib/adminSession';
import { dispatchConciergeNotification } from '@/lib/notifications';
import { paginateArray, parsePaginationParams } from '@/lib/pagination';
import { enforceRateLimit, publicWriteRateLimiter } from '@/lib/rateLimit';
import { defaultStore } from '@/lib/serverStore';
import { handleApiError, parseJsonBody } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await requireAdminSession();
    let orders = await defaultStore.listOrders();
    const status = new URL(request.url).searchParams.get('status')?.trim();
    if (status && status !== 'All') {
      orders = orders.filter((o) => o.status === status);
    }
    const paging = parsePaginationParams(request.url, { defaultLimit: 10 });
    if (!paging.enabled) {
      return Response.json({ orders });
    }
    const { items, pagination } = paginateArray(orders, paging.page, paging.limit);
    return Response.json({ orders: items, pagination });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request) {
  try {
    enforceRateLimit(request, publicWriteRateLimiter, 'orders');
    const body = await parseJsonBody(request);
    // Direct reservation orders cannot self-assert 'Paid' without verified Razorpay signature
    const order = await defaultStore.createOrder({
      ...body,
      paymentStatus: 'Pending Verification',
      razorpayOrderId: '',
      razorpayPaymentId: '',
    });
    void dispatchConciergeNotification('order.created', {
      orderId: order.id,
      customerName: order.customerName,
      total: order.totals?.total,
    });
    return Response.json({ order }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
