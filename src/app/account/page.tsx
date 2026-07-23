import { createClient } from '@/lib/supabase/server';
export default async function Overview() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [{ count: kids }, { count: ents }, { data: sub }] = await Promise.all([
    supabase.from('child_profiles').select('*', { count: 'exact', head: true }).eq('parent_id', user!.id),
    supabase.from('entitlements').select('*', { count: 'exact', head: true }).eq('user_id', user!.id),
    supabase.from('subscriptions').select('plan_code,status').eq('user_id', user!.id).in('status', ['trialing', 'active']).maybeSingle(),
  ]);
  return (
    <div className="card">
      <h2>Welcome back 👋</h2>
      <p className="muted">Child profiles: {kids ?? 0} · Owned items: {ents ?? 0} · Membership: {sub ? sub.plan_code : 'none'}</p>
    </div>
  );
}
