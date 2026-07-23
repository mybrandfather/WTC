import { createClient } from '@/lib/supabase/server';
import { getSessionRole } from '@/lib/role';
import { ROLE_PRODUCT_TYPE, canManageContent } from '@/lib/rbac';
import { NextResponse } from 'next/server';
import { z } from 'zod';

const schema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(4000).optional(),
  price_cents: z.number().int().min(0),
  sale_cents: z.number().int().min(0).nullable().optional(),
  age_group: z.string().optional(),
  reading_level: z.string().optional(),
  narrator: z.string().optional(),
  difficulty: z.string().optional(),
  series_id: z.string().uuid().nullable().optional(),
  tags: z.array(z.string()).optional(),
  character_ids: z.array(z.string().uuid()).optional(),
});

export async function POST(req: Request) {
  const { userId, role } = await getSessionRole();
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const type = ROLE_PRODUCT_TYPE[role!];
  if (!type && !canManageContent(role)) return NextResponse.json({ error: 'role cannot create products' }, { status: 403 });

  const p = schema.safeParse(await req.json());
  if (!p.success) return NextResponse.json({ error: p.error.issues[0].message }, { status: 400 });

  const supabase = await createClient();
  const slug = p.data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + Date.now().toString(36);
  const sku = (type ?? 'mix').toUpperCase().slice(0, 3) + '-' + Date.now().toString(36).toUpperCase();

  // RLS independently verifies created_by + type. We pass type from the role.
  const { data, error } = await supabase.from('products').insert({
    title: p.data.title, slug, sku, type: type ?? 'story_book',
    description: p.data.description, price_cents: p.data.price_cents, sale_cents: p.data.sale_cents ?? null,
    age_group: p.data.age_group, reading_level: p.data.reading_level, narrator: p.data.narrator,
    difficulty: p.data.difficulty, series_id: p.data.series_id ?? null, tags: p.data.tags ?? [],
    created_by: userId, status: 'draft', workflow_stage: 'idea',
  }).select('id').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (p.data.character_ids?.length) {
    await supabase.from('product_characters').insert(p.data.character_ids.map(cid => ({ product_id: data!.id, character_id: cid })));
  }
  return NextResponse.json({ ok: true, id: data!.id });
}
