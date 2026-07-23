import { createClient } from '@/lib/supabase/server';
import { stripe, ensureCustomer } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase/admin';
import { track } from '@/lib/analytics';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { productIds } = await req.json() as { productIds: string[] };
  if (!productIds?.length) return NextResponse.json({ error: 'empty cart' }, { status: 400 });

  // Server recomputes prices from the DB — never trusts client amounts.
  const admin = createAdminClient();
  const { data: products } = await admin.from('products')
    .select('id,title,price_cents,sale_cents,status,publish_at').in('id', productIds);
  const buyable = (products ?? []).filter(p => p.status === 'published' || (p.status === 'scheduled' && p.publish_at && new Date(p.publish_at) <= new Date()));
  if (!buyable.length) return NextResponse.json({ error: 'no buyable products' }, { status: 400 });

  const { data: profile } = await supabase.from('profiles').select('stripe_customer_id,email').eq('id', user.id).single();
  const customer = await ensureCustomer({ email: profile!.email, userId: user.id, existing: profile!.stripe_customer_id });
  if (!profile!.stripe_customer_id) await admin.from('profiles').update({ stripe_customer_id: customer }).eq('id', user.id);

  const session = await stripe.checkout.sessions.create({
    mode: 'payment', customer,
    line_items: buyable.map(p => ({
      price_data: { currency: 'usd', product_data: { name: p.title }, unit_amount: p.sale_cents ?? p.price_cents },
      quantity: 1,
    })),
    payment_method_types: ['card'], // Apple Pay & Google Pay surface automatically
    success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/account/library?purchased=1`,
    cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/shop`,
    metadata: { user_id: user.id, product_ids: buyable.map(p => p.id).join(',') },
  });
  await track('checkout_start', { userId: user.id });
  return NextResponse.json({ url: session.url });
}
