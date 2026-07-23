import { createClient } from '@/lib/supabase/server';
import { stripe, ensureCustomer, PLAN_PRICE, PLAN_INCLUDED } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { planCode } = await req.json() as { planCode: 'story_explorer' | 'family' };
  const basePrice = PLAN_PRICE[planCode];
  if (!basePrice) return NextResponse.json({ error: 'plan not configured' }, { status: 400 });

  const admin = createAdminClient();
  const { count } = await admin.from('child_profiles').select('*', { count: 'exact', head: true }).eq('parent_id', user.id);
  const extra = Math.max(0, (count ?? 0) - PLAN_INCLUDED[planCode]);

  const { data: profile } = await supabase.from('profiles').select('stripe_customer_id,email').eq('id', user.id).single();
  const customer = await ensureCustomer({ email: profile!.email, userId: user.id, existing: profile!.stripe_customer_id });
  if (!profile!.stripe_customer_id) await admin.from('profiles').update({ stripe_customer_id: customer }).eq('id', user.id);

  const items: { price: string; quantity?: number }[] = [{ price: basePrice }];
  if (extra > 0 && process.env.STRIPE_PRICE_EXTRA_CHILD) items.push({ price: process.env.STRIPE_PRICE_EXTRA_CHILD, quantity: extra });

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription', customer, line_items: items,
    subscription_data: { trial_period_days: 7, metadata: { user_id: user.id, plan_code: planCode } },
    success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/account/subscription?started=1`,
    cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/account/subscription`,
    metadata: { user_id: user.id, plan_code: planCode },
  });
  return NextResponse.json({ url: session.url });
}
