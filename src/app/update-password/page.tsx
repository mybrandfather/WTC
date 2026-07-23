'use client';
import { useState } from 'react';
import { updatePassword } from '@/app/auth/actions';
export default function Update() {
  const [err, setErr] = useState<string | null>(null);
  return (
    <main className="wrap page">
      <form className="auth-card" action={async (fd) => { const r = await updatePassword(fd); if (r?.error) setErr(r.error); }}>
        <h2 style={{ textAlign: 'center' }}>Choose a new password</h2>
        {err && <p className="error">{err}</p>}
        <div className="field"><label>New password</label><input type="password" name="password" minLength={8} required /></div>
        <button className="btn btn-primary" style={{ width: '100%' }}>Update password</button>
      </form>
    </main>
  );
}
