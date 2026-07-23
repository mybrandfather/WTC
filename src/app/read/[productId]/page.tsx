import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import EbookReader from '@/app/components/EbookReader';
import MediaPlayer from '@/app/components/MediaPlayer';

export default async function ReadPage({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/read/${productId}`);

  const { data: allowed } = await supabase.rpc('can_stream', { p_product: productId });
  const { data: product } = await supabase.from('products').select('title,type').eq('id', productId).single();
  if (!product) redirect('/shop');

  return (
    <main className="wrap page reader-wrap">
      <h1>{product.title}</h1>
      {!allowed ? (
        <div className="reader-gate">
          🔒 This title needs a membership or purchase.
          <div style={{ marginTop: 14 }}><a className="btn btn-primary" href="/plans">See membership</a> <a className="btn btn-ghost" href={`/shop`}>Buy it</a></div>
        </div>
      ) : product.type === 'ebook' || product.type === 'printable' ? (
        <EbookReader productId={productId} />
      ) : product.type === 'audiobook' ? (
        <MediaPlayer productId={productId} kind="audio" />
      ) : (
        <MediaPlayer productId={productId} kind="video" />
      )}
    </main>
  );
}
