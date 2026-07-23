import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';
const schema = z.object({ productId: z.string().uuid(), rating: z.number().int().min(1).max(5), body: z.string().max(2000).optional() });
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const p = schema.safeParse(await req.json());
  if (!p.success) return NextResponse.json({ error: p.error.issues[0].message }, { status: 400 });
  const { data: canStream } = await supabase.rpc('can_stream', { p_product: p.data.productId });
  if (!canStream) return NextResponse.json({ error: 'only customers can review' }, { status: 403 });
  const { error } = await supabase.from('reviews').upsert(
    { product_id: p.data.productId, user_id: user.id, rating: p.data.rating, body: p.data.body ?? null },
    { onConflict: 'product_id,user_id' });
  return error ? NextResponse.json({ error: error.message }, { status: 400 }) : NextResponse.json({ ok: true });
}
