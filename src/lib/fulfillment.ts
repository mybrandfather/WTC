// Single source of truth for paid access. Called by Stripe & PayPal webhooks with
// the service-role client. Idempotent: orders.provider_ref is unique, and
// entitlements upsert on (user_id, product_id, kind).
import { createAdminClient } from '@/lib/supabase/admin';
import { track } from '@/lib/analytics';

export async function fulfillPurchase(opts: {
  userId: string; productIds: string[]; provider: 'stripe' | 'paypal';
  providerRef: string; totalCents: number;
}) {
  const admin = createAdminClient();
  // idempotency guard
  const { data: existing } = await admin.from('orders').select('id').eq('provider_ref', opts.providerRef).maybeSingle();
  if (existing) return { alreadyProcessed: true };

  const { data: order } = await admin.from('orders').insert({
    user_id: opts.userId, status: 'paid', provider: opts.provider,
    provider_ref: opts.providerRef, total_cents: opts.totalCents, subtotal_cents: opts.totalCents,
  }).select('id').single();

  for (const pid of opts.productIds) {
    await admin.from('order_items').insert({ order_id: order!.id, product_id: pid, unit_cents: 0 });
    await admin.from('entitlements').upsert(
      { user_id: opts.userId, product_id: pid, kind: 'download', order_id: order!.id },
      { onConflict: 'user_id,product_id,kind' }
    );
    await track('purchase', { userId: opts.userId, productId: pid });
  }
  return { ok: true };
}

export async function upsertSubscription(opts: {
  userId: string; planCode: 'story_explorer' | 'family'; status: string;
  providerSubId: string; periodEnd?: number; extraChildren?: number;
}) {
  const admin = createAdminClient();
  await admin.from('subscriptions').upsert({
    user_id: opts.userId, plan_code: opts.planCode, status: opts.status as never,
    provider: 'stripe', provider_sub_id: opts.providerSubId,
    current_period_end: opts.periodEnd ? new Date(opts.periodEnd * 1000).toISOString() : null,
    extra_children: opts.extraChildren ?? 0,
  }, { onConflict: 'provider_sub_id' });
}
