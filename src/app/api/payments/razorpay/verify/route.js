import { handleApiError, parseJsonBody } from '@/lib/apiResponse';
import { dispatchConciergeNotification } from '@/lib/notifications';
import { enforceRateLimit, publicWriteRateLimiter } from '@/lib/rateLimit';
import { verifyRazorpaySignature } from '@/lib/razorpay';
import { defaultStore } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    enforceRateLimit(request, publicWriteRateLimiter, 'rzp-verify');
    const body = await parseJsonBody(request);
    const {
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
      orderDetails,
    } = body || {};

    const valid = verifyRazorpaySignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!valid) {
      const err = new Error('Razorpay payment verification failed.');
      err.status = 400;
      throw err;
    }

    const { order, alreadyProcessed } = await defaultStore.completeRazorpayOrder({
      razorpayOrderId,
      razorpayPaymentId,
      orderDetails,
    });

    if (!alreadyProcessed) {
      void dispatchConciergeNotification('order.paid', {
        orderId: order.id,
        total: order.totals?.total,
      });
    }

    return Response.json({ order, alreadyProcessed }, { status: alreadyProcessed ? 200 : 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
