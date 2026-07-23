'use client';
import { useState } from 'react';
import { signUp } from '@/app/auth/actions';
export default function SignUp() {
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <main className="wrap page">
      <form className="auth-card" action={async (fd) => {
        const r = await signUp(fd);
        if (r?.error) { setErr(r.error); setMsg(null); }
        else if (r?.needsVerification) { setMsg('Check your email to verify your account.'); setErr(null); }
      }}>
        <h2 style={{ textAlign: 'center' }}>Create your parent account</h2>
        {err && <p className="error">{err}</p>}
        {msg && <p className="error" style={{ background: '#DDF6EA', color: '#2E8E7E' }}>{msg}</p>}
        <div className="field"><label>Your name</label><input name="full_name" required /></div>
        <div className="field"><label>Email</label><input type="email" name="email" required /></div>
        <div className="field"><label>Password (8+ characters)</label><input type="password" name="password" minLength={8} required /></div>
        <label className="checkbox-row"><input type="checkbox" name="parental_consent" required /> I am the parent/guardian, am 18+, and consent to creating child profiles under my supervision (required).</label>
        <label className="checkbox-row"><input type="checkbox" name="marketing_optin" /> Send me free printables &amp; offers.</label>
        <button className="btn btn-primary" style={{ width: '100%' }}>Create account</button>
        <p className="muted" style={{ textAlign: 'center' }}>Already have an account? <a href="/login">Log in</a></p>
      </form>
    </main>
  );
}
