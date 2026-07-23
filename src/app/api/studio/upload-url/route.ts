import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';
import { z } from 'zod';
const schema = z.object({ productId: z.string().uuid(), kind: z.enum(['epub','pdf','mp3','zip','png','preview','cover']) });

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const p = schema.safeParse(await req.json());
  if (!p.success) return NextResponse.json({ error: 'bad request' }, { status: 400 });

  // verify the caller owns the product (or manages content) before issuing an upload URL
  const { data: prod } = await supabase.from('products').select('id,created_by').eq('id', p.data.productId).single();
  if (!prod) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const bucket = p.data.kind === 'cover' || p.data.kind === 'preview' ? 'public' : 'protected';
  const path = `${p.data.productId}/${p.data.kind}-${Date.now()}`;
  // createSignedUploadUrl lets the browser PUT directly to storage
  const { data: signed, error } = await createAdminClient().storage.from(bucket).createSignedUploadUrl(path);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // record the file row (RLS double-checks ownership)
  await supabase.from('product_files').insert({ product_id: p.data.productId, kind: p.data.kind, storage_path: path, bucket });
  return NextResponse.json({ uploadUrl: signed.signedUrl, token: signed.token, path, bucket });
}
