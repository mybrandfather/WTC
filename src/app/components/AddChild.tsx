'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
export default function AddChild() {
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  async function add() {
    const r = await fetch('/api/children', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
    const d = await r.json();
    if (!r.ok) return setErr(d.error);
    setName(''); router.refresh();
  }
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <input className="field" style={{ flex: 1 }} value={name} onChange={e => setName(e.target.value)} placeholder="Child's name" />
      <button className="btn btn-primary" onClick={add} disabled={!name}>Add profile</button>
      {err && <span className="error">{err}</span>}
    </div>
  );
}
