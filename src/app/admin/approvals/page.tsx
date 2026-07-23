import { createClient } from '@/lib/supabase/server';
import { PRODUCT_TYPE_LABEL } from '@/lib/rbac';
import WorkflowBar from '@/app/components/WorkflowBar';
export default async function Approvals() {
  const supabase = await createClient();
  // RLS: content managers & super admin see ALL products.
  const { data: queue } = await supabase.from('products').select('*').eq('workflow_stage', 'pending_approval').order('updated_at', { ascending: false });
  return (
    <main className="wrap page">
      <h1>Approval Queue</h1>
      <p className="muted">Content Managers review submitted work and publish it. Creators cannot publish their own products.</p>
      <div className="card">
        {!queue?.length && <p className="muted">Nothing waiting for review. 🎉</p>}
        <table><thead><tr><th>Title</th><th>Type</th><th>Submitted</th><th>Decision</th></tr></thead><tbody>
          {(queue ?? []).map(p => (
            <tr key={p.id}><td>{p.title}</td><td>{PRODUCT_TYPE_LABEL[p.type] ?? p.type}</td>
              <td>{new Date(p.updated_at).toLocaleDateString()}</td>
              <td><WorkflowBar productId={p.id} current={p.workflow_stage} /></td></tr>
          ))}
        </tbody></table>
      </div>
    </main>
  );
}
