import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { productId, action } = await req.json() as { productId: string; action: 'add' | 'remove' };
  if (action === 'remove') await supabase.from('wishlist').delete().eq('user_id', user.id).eq('product_id', productId);
  else await supabase.from('wishlist').upsert({ user_id: user.id, product_id: productId }, { onConflict: 'user_id,product_id' });
  return NextResponse.json({ ok: true });
}
