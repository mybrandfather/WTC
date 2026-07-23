import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';
import { z } from 'zod';
const schema = z.object({ name: z.string().min(1).max(40), avatar: z.string().max(8).optional(), age_group: z.string().optional() });

// Creating a child profile requires a prior consent record (COPPA).
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const p = schema.safeParse(await req.json());
  if (!p.success) return NextResponse.json({ error: p.error.issues[0].message }, { status: 400 });

  const admin = createAdminClient();
  const { data: consent } = await admin.from('consent_records').select('id').eq('parent_id', user.id).order('consented_at', { ascending: false }).limit(1).maybeSingle();
  if (!consent) return NextResponse.json({ error: 'parental consent required' }, { status: 403 });

  const { count } = await supabase.from('child_profiles').select('*', { count: 'exact', head: true }).eq('parent_id', user.id);
  const { data: sub } = await supabase.from('subscriptions').select('plan_code,status').eq('user_id', user.id).in('status', ['trialing', 'active']).maybeSingle();
  const included = sub?.plan_code === 'family' ? 3 : 1;
  const billable = (count ?? 0) >= included;

  const { error } = await supabase.from('child_profiles').insert({
    parent_id: user.id, consent_id: consent.id, name: p.data.name,
    avatar: p.data.avatar ?? '🦊', age_group: p.data.age_group ?? 'ages_4_7', is_billable: billable,
  });
  return error ? NextResponse.json({ error: error.message }, { status: 400 }) : NextResponse.json({ ok: true, billable });
}
