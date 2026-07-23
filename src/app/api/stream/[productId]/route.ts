import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { track } from '@/lib/analytics';
import { NextResponse, type NextRequest } from 'next/server';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data: allowed } = await supabase.rpc('can_stream', { p_product: productId });
  if (!allowed) return NextResponse.json({ error: 'forbidden', reason: 'subscribe or purchase to access' }, { status: 403 });

  const admin = createAdminClient();
  const { data: product } = await admin.from('products').select('stream_url').eq('id', productId).single();
  if (!product?.stream_url) return NextResponse.json({ error: 'no stream' }, { status: 404 });
  const { data: signed } = await admin.storage.from('protected').createSignedUrl(product.stream_url, 600);
  await track('stream_start', { userId: user.id, productId });
  return NextResponse.json({ url: signed?.signedUrl });
}
