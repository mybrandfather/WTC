import { createClient } from '@/lib/supabase/server';
import { money } from '@/lib/money';
import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Shop · WonderTales',
  description: "Children's ebooks, audiobooks, video stories, DIY crafts and printable activities.",
};
export const revalidate = 300;

export default async function Shop({ searchParams }: { searchParams: Promise<{ q?: string; type?: string }> }) {
  const { q, type } = await searchParams;
  const supabase = await createClient();
  let products;
  if (q) ({ data: products } = await supabase.rpc('search_products', { q }));
  else {
    let query = supabase.from('live_products').select('*').order('created_at', { ascending: false });
    if (type) query = query.eq('type', type);
    ({ data: products } = await query);
  }
  return (
    <main className="wrap page">
      <h1>Shop</h1>
      <form className="search-bar" action="/shop"><input type="search" name="q" defaultValue={q} placeholder="Search stories…" aria-label="Search" /><button className="btn btn-primary">Search</button></form>
      <div className="product-grid">
        {(products ?? []).map((p: { id: string; slug: string; title: string; type: string; price_cents: number; sale_cents: number | null }) => (
          <Link key={p.id} href={`/shop/${p.slug}`} className="pcard">
            <div className={`cover c-${p.type}`} aria-hidden>📖</div>
            <div className="pbody"><span className="ptype">{p.type.replace('_', ' ')}</span><h3>{p.title}</h3>
              <div className="price-row">{money(p.sale_cents ?? p.price_cents)}</div></div>
          </Link>
        ))}
        {!products?.length && <p>No stories found. Try another search.</p>}
      </div>
    </main>
  );
}
