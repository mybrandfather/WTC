'use client';
import { useState } from 'react';
import { requestReset } from '@/app/auth/actions';
export default function Reset() {
  const [sent, setSent] = useState(false);
  return (
    <main className="wrap page">
      <form className="auth-card" action={async (fd) => { await requestReset(fd); setSent(true); }}>
        <h2 style={{ textAlign: 'center' }}>Reset password</h2>
        {sent ? <p className="error" style={{ background: '#DDF6EA', color: '#2E8E7E' }}>If that email exists, a reset link is on its way.</p> : <>
          <div className="field"><label>Email</label><input type="email" name="email" required /></div>
          <button className="btn btn-primary" style={{ width: '100%' }}>Send reset link</button></>}
      </form>
    </main>
  );
}
