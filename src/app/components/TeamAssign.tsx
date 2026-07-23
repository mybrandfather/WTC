'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { STAFF_ROLES, ROLE_LABEL } from '@/lib/rbac';
export default function TeamAssign() {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('book_creator');
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  async function assign() {
    const r = await fetch('/api/admin/team', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, role }) });
    const d = await r.json();
    setMsg(r.ok ? `Assigned ${ROLE_LABEL[role as keyof typeof ROLE_LABEL]} to ${email}` : d.error);
    if (r.ok) router.refresh();
  }
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
      <div className="field" style={{ flex: 1, minWidth: 220 }}><label>Member email</label><input value={email} onChange={e => setEmail(e.target.value)} placeholder="sibling@email.com" /></div>
      <div className="field"><label>Role</label><select value={role} onChange={e => setRole(e.target.value)}>{STAFF_ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></div>
      <button className="btn btn-primary" onClick={assign} disabled={!email}>Assign</button>
      {msg && <p className="muted" style={{ width: '100%' }}>{msg}</p>}
    </div>
  );
}
