import { NextResponse } from 'next/server';
import { logError } from '@/lib/logger';
// PayPal webhook for async events (refunds/disputes). Verify with PAYPAL_WEBHOOK_ID
// via /v1/notifications/verify-webhook-signature before trusting in production.
export async function POST(req: Request) {
  try {
    const event = await req.json();
    // TODO: verify signature, then handle PAYMENT.CAPTURE.REFUNDED -> revoke entitlement, etc.
    if (event?.event_type === 'PAYMENT.CAPTURE.REFUNDED') {
      await logError('paypal refund received (handle entitlement revocation)', { id: event.id }, undefined);
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'bad payload' }, { status: 400 });
  }
}
