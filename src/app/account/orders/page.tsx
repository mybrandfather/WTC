import { createClient } from '@/lib/supabase/server';
import { money } from '@/lib/money';
export default async function Orders() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: orders } = await supabase.from('orders').select('*').eq('user_id', user!.id).order('created_at', { ascending: false });
  return (<div className="card"><h2>Orders</h2><table><thead><tr><th>Date</th><th>Provider</th><th>Total</th><th>Status</th></tr></thead><tbody>
    {(orders ?? []).map(o => <tr key={o.id}><td>{new Date(o.created_at).toLocaleDateString()}</td><td>{o.provider}</td><td>{money(o.total_cents)}</td><td>{o.status}</td></tr>)}
  </tbody></table>{!orders?.length && <p className="muted">No orders yet.</p>}</div>);
}
