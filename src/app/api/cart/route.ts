import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ items: [] });
  const { data } = await supabase.from('cart_items').select('product_id').eq('cart_user_id', user.id);
  return NextResponse.json({ items: data?.map(d => d.product_id) ?? [] });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { productId, action } = await req.json() as { productId: string; action: 'add' | 'remove' };
  await supabase.from('carts').upsert({ user_id: user.id }, { onConflict: 'user_id' });
  if (action === 'remove') await supabase.from('cart_items').delete().eq('cart_user_id', user.id).eq('product_id', productId);
  else await supabase.from('cart_items').upsert({ cart_user_id: user.id, product_id: productId }, { onConflict: 'cart_user_id,product_id' });
  return NextResponse.json({ ok: true });
}
