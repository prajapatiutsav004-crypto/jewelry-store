import { handleApiError } from '@/lib/apiResponse';
import { dispatchConciergeNotification } from '@/lib/notifications';
import { verifyRazorpayWebhookSignature } from '@/lib/razorpay';
import { defaultStore } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    if (!secret) {
      const err = new Error('Razorpay webhook secret is not configured.');
      err.status = 503;
      throw err;
    }

    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature') || '';
    if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) {
      const err = new Error('Invalid Razorpay webhook signature.');
      err.status = 400;
      throw err;
    }

    let event;
    try {
      event = JSON.parse(rawBody);
    } catch {
      const err = new Error('Malformed webhook JSON.');
      err.status = 400;
      throw err;
    }

    const eventName = event?.event;
    if (eventName !== 'payment.captured' && eventName !== 'order.paid') {
      return Response.json({ ok: true, ignored: true, event: eventName });
    }

    const paymentEntity = event?.payload?.payment?.entity;
    const orderEntity = event?.payload?.order?.entity;
    const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;
    const razorpayPaymentId = paymentEntity?.id;

    const result = await defaultStore.fulfillRazorpayWebhook({
      razorpayOrderId,
      razorpayPaymentId,
    });

    if (result?.order && !result.alreadyProcessed) {
      void dispatchConciergeNotification('order.paid.webhook', {
        orderId: result.order.id,
        total: result.order.totals?.total,
      });
    }

    return Response.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
