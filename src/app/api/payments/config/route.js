import { getRazorpayConfig } from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(getRazorpayConfig());
}
