import { createClient } from '@/lib/supabase/server';
import { getSessionRole } from '@/lib/role';
import { money } from '@/lib/money';
import { canSeeFinancials, ROLE_LABEL } from '@/lib/rbac';
export default async function Admin() {
  const { role } = await getSessionRole();
  const supabase = await createClient();
  const [{ count: products }, { count: pending }, { count: team }] = await Promise.all([
    supabase.from('products').select('*', { count: 'exact', head: true }),
    supabase.from('products').select('*', { count: 'exact', head: true }).eq('workflow_stage', 'pending_approval'),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).not('staff_role', 'is', null),
  ]);
  // financials only loaded for super_admin (RLS also blocks others)
  let revenue = 0, subs = 0;
  if (canSeeFinancials(role)) {
    const [{ data: orders }, { count: s }] = await Promise.all([
      supabase.from('orders').select('total_cents').eq('status', 'paid'),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).in('status', ['trialing', 'active']),
    ]);
    revenue = (orders ?? []).reduce((n, o) => n + o.total_cents, 0); subs = s ?? 0;
  }
  return (
    <main className="wrap page">
      <h1>{role === 'super_admin' ? 'Super Admin' : 'Content'} Dashboard</h1>
      <p className="muted">Signed in as {role ? ROLE_LABEL[role] : 'staff'}.</p>
      <div className="product-grid" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
        <a className="card" href="/admin/approvals"><strong style={{ fontSize: '1.8rem' }}>{pending ?? 0}</strong><div className="muted">Pending approval</div></a>
        <div className="card"><strong style={{ fontSize: '1.8rem' }}>{products ?? 0}</strong><div className="muted">Products</div></div>
        <a className="card" href="/admin/team"><strong style={{ fontSize: '1.8rem' }}>{team ?? 0}</strong><div className="muted">Content team</div></a>
        {canSeeFinancials(role)
          ? <div className="card"><strong style={{ fontSize: '1.8rem' }}>{money(revenue)}</strong><div className="muted">Revenue (paid)</div></div>
          : <div className="card"><strong style={{ fontSize: '1.4rem' }}>🔒</strong><div className="muted">Financials (Super Admin only)</div></div>}
      </div>
      {canSeeFinancials(role) && <div className="card"><h2>Business</h2><p className="muted">Active subscriptions: {subs} · Manage via Orders, Subscriptions, Coupons, Campaigns (super-admin-only routes).</p></div>}
      <div className="card"><h2>Quick links</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <a className="btn btn-soft" href="/admin/approvals">Approval queue</a>
          {role === 'super_admin' && <a className="btn btn-soft" href="/admin/team">Manage team</a>}
          <a className="btn btn-soft" href="/studio">Open Studio</a>
        </div>
      </div>
    </main>
  );
}
