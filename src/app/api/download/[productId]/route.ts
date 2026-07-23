import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { track } from '@/lib/analytics';
import { logError } from '@/lib/logger';
import { NextResponse, type NextRequest } from 'next/server';

// Downloads are granted ONLY to purchasers. The can_download() DB function is the
// authority; the protected master file is exposed via a 60-second signed URL.
export async function GET(req: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data: allowed } = await supabase.rpc('can_download', { p_product: productId });
  if (!allowed) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const admin = createAdminClient();
  const { data: product } = await admin.from('products').select('file_url,title').eq('id', productId).single();
  if (!product?.file_url) return NextResponse.json({ error: 'no file' }, { status: 404 });

  const { data: signed, error } = await admin.storage.from('protected').createSignedUrl(product.file_url, 60, { download: true });
  if (error || !signed) { await logError('signed url failed', { productId, error: String(error) }, user.id); return NextResponse.json({ error: 'unavailable' }, { status: 500 }); }

  const { data: ent } = await admin.from('entitlements').select('id').eq('user_id', user.id).eq('product_id', productId).eq('kind', 'download').single();
  if (ent) await admin.from('download_log').insert({ entitlement_id: ent.id, ip: req.headers.get('x-forwarded-for')?.split(',')[0] ?? null, user_agent: req.headers.get('user-agent') });
  await track('download', { userId: user.id, productId });
  return NextResponse.redirect(signed.signedUrl);
}
