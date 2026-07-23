import { createClient } from '@/lib/supabase/server';
import { money } from '@/lib/money';
import SubActions from '@/app/components/SubActions';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Membership Plans' };
export const revalidate = 300;

export default async function PlansPage() {
  const supabase = await createClient();
  const [{ data: plans }, { data: { user } }] = await Promise.all([
    supabase.from('subscription_plans').select('code, name, base_cents, included_children, extra_child_cents').order('base_cents'),
    supabase.auth.getUser(),
  ]);

  let hasSub = false;
  if (user) {
    const { data } = await supabase.from('subscriptions').select('status').eq('user_id', user.id).in('status', ['trialing', 'active']).maybeSingle();
    hasSub = !!data;
  }

  return (
    <main className="wrap page">
      <div style={{ textAlign: 'center', marginBottom: 36 }}>
        <span className="eyebrow">Membership</span>
        <h1>Unlimited Reading, One Simple Plan</h1>
        <p className="muted" style={{ maxWidth: 520, margin: '10px auto 0' }}>
          Unlimited online access to stories and audiobooks. Cancel anytime — no contracts.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 20, maxWidth: 700, margin: '0 auto 36px' }}>
        {(plans ?? []).map(p => (
          <div className="card" key={p.code} style={{ textAlign: 'center' }}>
            <h2>{p.name}</h2>
            <div className="price-big">{money(p.base_cents)}<span style={{ fontSize: '.9rem', fontWeight: 600 }}>/mo</span></div>
            <p className="muted">{p.included_children} {p.included_children === 1 ? 'child' : 'children'} included</p>
            <p className="muted">+{money(p.extra_child_cents)}/mo per additional child</p>
          </div>
        ))}
      </div>

      <div style={{ textAlign: 'center' }}>
        {user ? (
          <SubActions hasSub={hasSub} />
        ) : (
          <>
            <p className="muted" style={{ marginBottom: 12 }}>Sign in to start your membership.</p>
            <a className="btn btn-primary" href="/login?next=/plans">Log in to subscribe</a>
          </>
        )}
      </div>

      <div className="card" style={{ maxWidth: 640, margin: '48px auto 0' }}>
        <h3 style={{ fontSize: '1rem', marginBottom: 8 }}>Prefer to own your favorites?</h3>
        <p className="muted">Every story is also available to buy individually and keep forever in your library. <a href="/shop" style={{ color: 'var(--coral-deep)', fontWeight: 700 }}>Browse the shop →</a></p>
      </div>
    </main>
  );
}
