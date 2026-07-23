import { getSessionRole } from '@/lib/role';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';
import { z } from 'zod';
const schema = z.object({ email: z.string().email(), role: z.enum(['super_admin','content_manager','book_creator','audiobook_creator','puzzle_creator','sticker_creator']).nullable() });
export async function POST(req: Request) {
  const { role } = await getSessionRole();
  if (role !== 'super_admin') return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const p = schema.safeParse(await req.json());
  if (!p.success) return NextResponse.json({ error: 'bad request' }, { status: 400 });
  const admin = createAdminClient();
  const { error } = await admin.from('profiles').update({ staff_role: p.data.role, is_admin: p.data.role === 'super_admin' }).eq('email', p.data.email);
  return error ? NextResponse.json({ error: error.message }, { status: 400 }) : NextResponse.json({ ok: true });
}
