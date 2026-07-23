import { stripe } from '@/lib/stripe';
import { fulfillPurchase, upsertSubscription } from '@/lib/fulfillment';
import { logError } from '@/lib/logger';
import { NextResponse } from 'next/server';
import type Stripe from 'stripe';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const sig = req.headers.get('stripe-signature');
  const body = await req.text(); // raw body required for signature verification
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig!, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (e) {
    await logError('stripe webhook signature failed', { msg: String(e) });
    return NextResponse.json({ error: 'bad signature' }, { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.mode === 'payment') {
          await fulfillPurchase({
            userId: s.metadata!.user_id,
            productIds: (s.metadata!.product_ids || '').split(',').filter(Boolean),
            provider: 'stripe', providerRef: s.id, totalCents: s.amount_total ?? 0,
          });
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription;
        await upsertSubscription({
          userId: sub.metadata.user_id,
          planCode: (sub.metadata.plan_code as 'story_explorer' | 'family') || 'story_explorer',
          status: sub.status, providerSubId: sub.id,
          periodEnd: sub.current_period_end,
        });
        break;
      }
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        await upsertSubscription({
          userId: sub.metadata.user_id,
          planCode: (sub.metadata.plan_code as 'story_explorer' | 'family') || 'story_explorer',
          status: 'canceled', providerSubId: sub.id,
        });
        break;
      }
    }
  } catch (e) {
    await logError('stripe webhook handler error', { type: event.type, msg: String(e) });
    return NextResponse.json({ error: 'handler error' }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
