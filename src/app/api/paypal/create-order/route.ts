import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createOrder } from '@/lib/paypal';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { productIds } = await req.json() as { productIds: string[] };

  const admin = createAdminClient();
  const { data: products } = await admin.from('products').select('id,price_cents,sale_cents,status').in('id', productIds);
  const buyable = (products ?? []).filter(p => p.status === 'published');
  const total = buyable.reduce((s, p) => s + (p.sale_cents ?? p.price_cents), 0);
  // custom_id ties the PayPal order back to user + products for fulfillment.
  const order = await createOrder(total, JSON.stringify({ u: user.id, p: buyable.map(b => b.id) }));
  return NextResponse.json({ id: order.id });
}
