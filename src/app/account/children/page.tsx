import { createClient } from '@/lib/supabase/server';
import AddChild from '@/app/components/AddChild';
export default async function Children() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: kids } = await supabase.from('child_profiles').select('*').eq('parent_id', user!.id);
  return (
    <div className="card">
      <h2>Child profiles</h2>
      <p className="muted">Extra profiles beyond your plan are $3.99/mo each.</p>
      <ul style={{ listStyle: 'none', margin: '14px 0' }}>
        {(kids ?? []).map(k => <li key={k.id} style={{ padding: '8px 0' }}>{k.avatar} <strong>{k.name}</strong> · {k.age_group}{k.is_billable ? ' · +$3.99/mo' : ' · included'}</li>)}
      </ul>
      <AddChild />
    </div>
  );
}
