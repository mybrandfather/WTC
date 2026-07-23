import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
export const revalidate = 600;
async function getChar(slug: string) {
  const supabase = await createClient();
  const { data: character } = await supabase.from('characters').select('*').eq('slug', slug).maybeSingle();
  if (!character) return null;
  const { data: links } = await supabase.from('product_characters').select('products(id,title,slug,type,status)').eq('character_id', character.id);
  const products = (links ?? []).map(l => l.products as unknown as { id: string; title: string; slug: string; type: string; status: string }).filter(p => p?.status === 'published');
  return { character, products };
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params; const d = await getChar(slug);
  if (!d) return { title: 'Character · WonderTales' };
  return { title: `${d.character.name} · WonderTales`, description: d.character.bio ?? d.character.tagline ?? undefined,
    alternates: { canonical: `${process.env.NEXT_PUBLIC_SITE_URL}/characters/${slug}` } };
}
export default async function CharacterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const d = await getChar(slug);
  if (!d) notFound();
  const jsonLd = { '@context': 'https://schema.org', '@type': 'Person', name: d.character.name, description: d.character.bio ?? d.character.tagline };
  return (
    <main className="wrap page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <span className="eyebrow">Character</span>
      <h1>{d.character.name}</h1>
      <p className="muted">{d.character.tagline}</p><p>{d.character.bio}</p>
      <h2 style={{ marginTop: 24 }}>Featuring {d.character.name}</h2>
      <div className="product-grid">
        {d.products.map(p => <Link key={p.id} href={`/shop/${p.slug}`} className="pcard"><div className={`cover c-${p.type}`}>📖</div><div className="pbody"><h3>{p.title}</h3></div></Link>)}
        {!d.products.length && <p className="muted">No published titles yet.</p>}
      </div>
    </main>
  );
}
