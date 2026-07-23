import { createClient } from '@/lib/supabase/server';
import { money } from '@/lib/money';
import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'WonderTales Club — Magical Stories for Growing Minds',
  description: 'Premium storybooks, audiobooks and reading adventures for children. Buy single stories to keep forever, or subscribe for unlimited access.',
};
export const revalidate = 300;

export default async function Home() {
  const supabase = await createClient();
  const [{ data: featured }, { data: plans }, { data: categories }] = await Promise.all([
    supabase.from('live_products').select('id, slug, title, type, price_cents, sale_cents, age_group, cover_image').order('created_at', { ascending: false }).limit(8),
    supabase.from('subscription_plans').select('code, name, base_cents, included_children').order('base_cents'),
    supabase.from('categories').select('slug, name').order('sort_order').limit(6),
  ]);

  return (
    <main>
      {/* Hero */}
      <section className="wrap page" style={{ textAlign: 'center', paddingBottom: 32 }}>
        <span className="eyebrow">✨ WonderTales Club</span>
        <h1 style={{ fontSize: '3rem' }}>Magical Stories for Growing Minds</h1>
        <p className="muted" style={{ maxWidth: 560, margin: '12px auto 24px' }}>
          Buy single stories to keep forever, or subscribe for unlimited online access to
          storybooks, audiobooks, and reading adventures — reviewed by our creative team
          before your child ever sees them.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link className="btn btn-primary" href="/shop">Browse the Library</Link>
          <Link className="btn btn-ghost" href="/plans">See Membership</Link>
        </div>
      </section>

      {/* Categories */}
      {(categories ?? []).length > 0 && (
        <section className="wrap" style={{ padding: '20px 0 44px' }}>
          <h2 style={{ fontSize: '1.3rem', marginBottom: 14 }}>Explore by Category</h2>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {(categories ?? []).map(c => (
              <Link key={c.slug} href={`/shop?category=${c.slug}`} className="btn btn-soft btn-sm" style={{ padding: '9px 18px' }}>
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured stories — pulls real published products (incl. Studio-published stories) */}
      <section className="wrap" style={{ padding: '0 0 56px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ fontSize: '1.3rem' }}>Featured Stories</h2>
          <Link href="/shop" style={{ fontWeight: 800, color: 'var(--coral-deep)' }}>View all →</Link>
        </div>
        {(featured ?? []).length === 0 ? (
          <p className="muted">New stories are on their way — check back soon! ✨</p>
        ) : (
          <div className="product-grid">
            {(featured ?? []).map(p => (
              <Link key={p.id} href={`/shop/${p.slug}`} className="pcard">
                <div className={`cover c-${p.type}`} aria-hidden>{p.cover_image ? '' : '📖'}</div>
                <div className="pbody">
                  <span className="ptype">{p.type.replace('_', ' ')}{p.age_group ? ` · Ages ${p.age_group}` : ''}</span>
                  <h3>{p.title}</h3>
                  <div className="price-row">
                    {p.price_cents === 0 ? 'Free' : money(p.sale_cents ?? p.price_cents)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Why parents love WonderTales */}
      <section className="wrap" style={{ padding: '0 0 56px' }}>
        <h2 style={{ fontSize: '1.3rem', marginBottom: 18, textAlign: 'center' }}>Why Parents Love WonderTales</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 16 }}>
          <div className="card"><strong>Human-reviewed, every story.</strong><p className="muted" style={{ marginTop: 6 }}>Every title is read and approved by our editorial team before it reaches your child — never generated on demand.</p></div>
          <div className="card"><strong>No ads. No autoplay. No data sold.</strong><p className="muted" style={{ marginTop: 6 }}>Ever. Your family&apos;s reading time stays private.</p></div>
          <div className="card"><strong>Cancel anytime.</strong><p className="muted" style={{ marginTop: 6 }}>No contracts, no pressure — just stories worth coming back to.</p></div>
        </div>
      </section>

      {/* Membership plans — real data from subscription_plans */}
      {(plans ?? []).length > 0 && (
        <section className="wrap" style={{ padding: '0 0 64px' }}>
          <h2 style={{ fontSize: '1.3rem', marginBottom: 18, textAlign: 'center' }}>Membership Plans</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 18, maxWidth: 700, margin: '0 auto' }}>
            {(plans ?? []).map(pl => (
              <div className="card" key={pl.code} style={{ textAlign: 'center' }}>
                <h3>{pl.name}</h3>
                <div className="price-big">{money(pl.base_cents)}<span style={{ fontSize: '.9rem', fontWeight: 600 }}>/mo</span></div>
                <p className="muted">{pl.included_children} {pl.included_children === 1 ? 'child' : 'children'} included</p>
                <Link className="btn btn-primary" href="/plans" style={{ marginTop: 12, width: '100%', justifyContent: 'center' }}>Choose {pl.name}</Link>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
