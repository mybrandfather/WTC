import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Privacy Policy' };

export default function PrivacyPage() {
  return (
    <main className="wrap page" style={{ maxWidth: 720 }}>
      <span className="eyebrow">Legal</span>
      <h1>Privacy Policy</h1>
      <div className="card" style={{ background: 'rgba(255,126,156,.08)', marginTop: 18 }}>
        <strong>Draft — pending legal review.</strong>
        <p className="muted" style={{ marginTop: 6 }}>
          This page describes what the WonderTales Club systems actually collect and do
          today. Because this platform serves children, please have this reviewed by a
          lawyer familiar with COPPA before accepting real signups from parents.
        </p>
      </div>

      <h2 style={{ fontSize: '1.1rem', marginTop: 28 }}>What we collect</h2>
      <p className="muted" style={{ marginTop: 8 }}>
        When a parent creates an account, we collect an email address and, if provided, a
        full name. When a parent adds a child profile, we collect a first name and an age
        or age group — nothing more. We do not collect a child&apos;s email address, and
        children do not create their own accounts.
      </p>

      <h2 style={{ fontSize: '1.1rem', marginTop: 20 }}>Payments</h2>
      <p className="muted" style={{ marginTop: 8 }}>
        Payments are processed by Stripe. We do not store your card number on our servers.
      </p>

      <h2 style={{ fontSize: '1.1rem', marginTop: 20 }}>What we never do</h2>
      <ul style={{ lineHeight: 2, paddingLeft: 20, marginTop: 8 }}>
        <li>We do not sell personal information to third parties.</li>
        <li>We do not run advertising or ad-tracking scripts on any page.</li>
        <li>We do not allow children to enter open text (no comments, no chat).</li>
      </ul>

      <h2 style={{ fontSize: '1.1rem', marginTop: 20 }}>Your rights</h2>
      <p className="muted" style={{ marginTop: 8 }}>
        You can request a copy of, or deletion of, your account data at any time by
        contacting us at <a href="/contact" style={{ color: 'var(--coral-deep)', fontWeight: 700 }}>our contact page</a>.
      </p>
    </main>
  );
}
