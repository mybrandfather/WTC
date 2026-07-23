'use client';
import { Suspense, useState } from 'react';
import { logIn } from '@/app/auth/actions';
import { useSearchParams } from 'next/navigation';

function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const next = useSearchParams().get('next') || '/account';
  return (
    <form className="auth-card" action={async (fd) => { const r = await logIn(fd); if (r?.error) setError(r.error); }}>
      <h2 style={{ textAlign: 'center' }}>Welcome back ✨</h2>
      {error && <p className="error">{error}</p>}
      <input type="hidden" name="next" value={next} />
      <div className="field"><label>Email</label><input type="email" name="email" required /></div>
      <div className="field"><label>Password</label><input type="password" name="password" required /></div>
      <button className="btn btn-primary" style={{ width: '100%' }}>Log in</button>
      <p className="muted" style={{ textAlign: 'center' }}><a href="/reset-password">Forgot password?</a> · <a href="/signup">Create account</a></p>
    </form>
  );
}

export default function Login() {
  return (
    <main className="wrap page">
      <Suspense fallback={<div className="auth-card"><p className="muted" style={{ textAlign: 'center' }}>Loading…</p></div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
