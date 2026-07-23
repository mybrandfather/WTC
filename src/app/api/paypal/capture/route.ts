import { createClient } from '@/lib/supabase/server';
import { captureOrder } from '@/lib/paypal';
import { fulfillPurchase } from '@/lib/fulfillment';
import { logError } from '@/lib/logger';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { orderId } = await req.json() as { orderId: string };
  try {
    const capture = await captureOrder(orderId);
    const unit = capture.purchase_units?.[0];
    const custom = JSON.parse(unit?.payments?.captures?.[0]?.custom_id || unit?.custom_id || '{}');
    if (custom.u !== user.id) return NextResponse.json({ error: 'owner mismatch' }, { status: 403 });
    const amount = Math.round(parseFloat(unit?.payments?.captures?.[0]?.amount?.value || '0') * 100);
    await fulfillPurchase({ userId: user.id, productIds: custom.p ?? [], provider: 'paypal', providerRef: orderId, totalCents: amount });
    return NextResponse.json({ ok: true });
  } catch (e) {
    await logError('paypal capture failed', { orderId, msg: String(e) }, user.id);
    return NextResponse.json({ error: 'capture failed' }, { status: 500 });
  }
}
