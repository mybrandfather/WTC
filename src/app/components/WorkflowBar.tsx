'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { WORKFLOW_STAGES } from '@/lib/rbac';
export default function WorkflowBar({ productId, current }: { productId: string; current: string }) {
  const [stage, setStage] = useState(current);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function move(to: string) {
    setBusy(true);
    const r = await fetch('/api/workflow', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId, to }) });
    setBusy(false);
    if (r.ok) { setStage(to); router.refresh(); }
    else alert((await r.json()).error || 'Not allowed');
  }
  return (
    <select value={stage} disabled={busy} onChange={e => move(e.target.value)} style={{ padding: '6px 10px', borderRadius: 10, border: '2px solid var(--lilac)', fontWeight: 700 }}>
      {WORKFLOW_STAGES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
    </select>
  );
}
