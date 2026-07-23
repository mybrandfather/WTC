import { createClient } from '@/lib/supabase/server';
import { money } from '@/lib/money';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import AddToCart from '@/app/components/AddToCart';

export const revalidate = 300; // ISR

async function getProduct(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from('live_products').select('*').eq('slug', slug).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) return { title: 'Not found · WonderTales' };
  const desc = (p.description ?? '').slice(0, 155);
  return {
    title: `${p.title} · WonderTales`,
    description: desc,
    alternates: { canonical: `${process.env.NEXT_PUBLIC_SITE_URL}/shop/${p.slug}` },
    openGraph: { title: p.title, description: desc, images: p.cover_image ? [p.cover_image] : [], type: 'website' },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) notFound();
  const price = p.sale_cents ?? p.price_cents;
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.title, sku: p.sku,
    description: p.description, image: p.cover_image ? [p.cover_image] : undefined,
    offers: { '@type': 'Offer', price: (price / 100).toFixed(2), priceCurrency: 'USD',
      availability: 'https://schema.org/InStock', url: `${process.env.NEXT_PUBLIC_SITE_URL}/shop/${p.slug}` },
    aggregateRating: p.rating_count > 0 ? { '@type': 'AggregateRating', ratingValue: p.rating_avg, reviewCount: p.rating_count } : undefined,
  };
  return (
    <main className="wrap page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="product-detail">
        <div className={`cover c-${p.type}`} aria-hidden>{p.cover_image ? <img src={p.cover_image} alt={p.title} /> : '📖'}</div>
        <div>
          <span className="eyebrow">{p.type.replace('_', ' ')} · {p.sku}</span>
          <h1>{p.title}</h1>
          <p>{p.description}</p>
          <div className="price-big">{money(price)}{p.sale_cents && <span className="was">{money(p.price_cents)}</span>}</div>
          <AddToCart productId={p.id} />
          <p className="muted">Buy to download permanently, or read online with a WonderTales membership.</p>
        </div>
      </article>
    </main>
  );
}
