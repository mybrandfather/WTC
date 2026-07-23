import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
export const revalidate = 600;
async function getSeries(slug: string) {
  const supabase = await createClient();
  const { data: series } = await supabase.from('series').select('*').eq('slug', slug).maybeSingle();
  if (!series) return null;
  const { data: products } = await supabase.from('live_products').select('id,title,slug,type').eq('series_id', series.id);
  return { series, products: products ?? [] };
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params; const d = await getSeries(slug);
  if (!d) return { title: 'Series · WonderTales' };
  return { title: `${d.series.title} · WonderTales`, description: d.series.description ?? undefined,
    alternates: { canonical: `${process.env.NEXT_PUBLIC_SITE_URL}/series/${slug}` } };
}
export default async function SeriesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const d = await getSeries(slug);
  if (!d) notFound();
  return (
    <main className="wrap page">
      <span className="eyebrow">Series</span><h1>{d.series.title}</h1><p>{d.series.description}</p>
      <div className="product-grid">
        {d.products.map((p: { id: string; title: string; slug: string; type: string }) => <Link key={p.id} href={`/shop/${p.slug}`} className="pcard"><div className={`cover c-${p.type}`}>📖</div><div className="pbody"><h3>{p.title}</h3></div></Link>)}
      </div>
    </main>
  );
}
