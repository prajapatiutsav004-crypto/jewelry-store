import { handleApiError, parseJsonBody } from '@/lib/apiResponse';
import { enforceRateLimit, publicWriteRateLimiter } from '@/lib/rateLimit';
import { createRazorpayOrder, getRazorpayConfig } from '@/lib/razorpay';
import { defaultStore } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    enforceRateLimit(request, publicWriteRateLimiter, 'rzp-order');
    const config = getRazorpayConfig();
    if (!config.enabled) {
      const err = new Error('Razorpay payment gateway is not configured on this server.');
      err.status = 503;
      throw err;
    }

    const body = await parseJsonBody(request);
    const quote = await defaultStore.validateAndQuoteOrder(body);
    const rzpOrder = await createRazorpayOrder({
      amountInINR: quote.totals.total,
      receipt: `SUV-${Date.now().toString().slice(-8)}`,
      notes: {
        customerName: String(body.customerName || '').slice(0, 60),
        phone: String(body.phone || '').slice(0, 20),
      },
    });

    await defaultStore.recordRazorpayIntent({
      razorpayOrderId: rzpOrder.id,
      items: quote.items,
      totals: quote.totals,
      orderSnapshot: body,
    });

    return Response.json({
      keyId: config.keyId,
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      totals: quote.totals,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
