import { createClient } from '@/lib/supabase/server';
import SubActions from '@/app/components/SubActions';
import { PLANS, money, subscriptionTotal } from '@/lib/money';
export default async function Subscription() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: sub } = await supabase.from('subscriptions').select('*').eq('user_id', user!.id).in('status', ['trialing', 'active', 'past_due']).maybeSingle();
  const { count } = await supabase.from('child_profiles').select('*', { count: 'exact', head: true }).eq('parent_id', user!.id);
  return (
    <div className="card">
      <h2>Membership</h2>
      {sub ? (
        <>
          <p className="muted">{PLANS[sub.plan_code as 'story_explorer' | 'family'].name} · {sub.status} · approx {money(subscriptionTotal(sub.plan_code, count ?? 0))}/mo</p>
          <SubActions hasSub />
        </>
      ) : (<><p className="muted">No active membership.</p><SubActions hasSub={false} /></>)}
    </div>
  );
}
