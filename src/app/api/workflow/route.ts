import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';
const schema = z.object({
  productId: z.string().uuid(),
  to: z.enum(['idea','writing','illustration','audio_production','review','ready_for_upload','pending_approval','published']),
  note: z.string().max(500).optional(),
});
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const p = schema.safeParse(await req.json());
  if (!p.success) return NextResponse.json({ error: 'bad request' }, { status: 400 });
  const { error } = await supabase.rpc('advance_workflow', { p_product: p.data.productId, p_to: p.data.to, p_note: p.data.note ?? null });
  return error ? NextResponse.json({ error: error.message }, { status: 403 }) : NextResponse.json({ ok: true });
}
