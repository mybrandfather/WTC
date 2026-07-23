import { createClient } from '@/lib/supabase/server';
import { getSessionRole } from '@/lib/role';
import { redirect } from 'next/navigation';
import { ROLE_LABEL } from '@/lib/rbac';
import TeamAssign from '@/app/components/TeamAssign';
export default async function Team() {
  const { role } = await getSessionRole();
  if (role !== 'super_admin') redirect('/admin');
  const supabase = await createClient();
  const { data: staff } = await supabase.from('profiles').select('email,full_name,staff_role').not('staff_role', 'is', null);
  return (
    <main className="wrap page">
      <h1>Content Team</h1>
      <p className="muted">Assign roles to your siblings. Each role unlocks exactly one product type and its own Studio; only Super Admins see revenue.</p>
      <div className="card"><h2>Assign a role</h2><TeamAssign /></div>
      <div className="card"><h2>Current team</h2><table><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>
        {(staff ?? []).map(s => <tr key={s.email}><td>{s.full_name ?? '—'}</td><td>{s.email}</td><td>{s.staff_role ? ROLE_LABEL[s.staff_role as keyof typeof ROLE_LABEL] : ''}</td></tr>)}
      </tbody></table></div>
    </main>
  );
}
