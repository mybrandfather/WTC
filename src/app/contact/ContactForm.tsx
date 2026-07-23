'use client';
import { useState } from 'react';

export default function ContactForm() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus('sending'); setError(null);
    const form = e.currentTarget;
    const body = {
      name: (form.elements.namedItem('name') as HTMLInputElement).value,
      email: (form.elements.namedItem('email') as HTMLInputElement).value,
      message: (form.elements.namedItem('message') as HTMLTextAreaElement).value,
    };
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Something went wrong');
      setStatus('sent');
      form.reset();
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Something went wrong');
    }
  }

  if (status === 'sent') {
    return <div className="card" style={{ textAlign: 'center' }}>✅ <strong>Message sent!</strong><p className="muted" style={{ marginTop: 6 }}>We&apos;ll get back to you within 1–2 business days.</p></div>;
  }

  return (
    <form className="auth-card" onSubmit={submit} style={{ maxWidth: 480 }}>
      {error && <p className="error">{error}</p>}
      <div className="field"><label>Your name</label><input name="name" required maxLength={120} /></div>
      <div className="field"><label>Email</label><input type="email" name="email" required /></div>
      <div className="field"><label>Message</label>
        <textarea name="message" required rows={5} maxLength={4000}
          style={{ width: '100%', border: '2px solid var(--lilac)', borderRadius: 12, padding: '12px 15px', fontFamily: 'var(--font-body)', fontWeight: 600 }} />
      </div>
      <button className="btn btn-primary" style={{ width: '100%' }} disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}
