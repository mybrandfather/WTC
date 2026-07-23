import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Terms of Service' };

export default function TermsPage() {
  return (
    <main className="wrap page" style={{ maxWidth: 720 }}>
      <span className="eyebrow">Legal</span>
      <h1>Terms of Service</h1>
      <div className="card" style={{ background: 'rgba(255,126,156,.08)', marginTop: 18 }}>
        <strong>Draft — pending legal review.</strong>
        <p className="muted" style={{ marginTop: 6 }}>
          Please have a lawyer review these terms before launch, particularly the
          subscription cancellation and refund language below.
        </p>
      </div>

      <h2 style={{ fontSize: '1.1rem', marginTop: 28 }}>Accounts</h2>
      <p className="muted" style={{ marginTop: 8 }}>
        WonderTales Club accounts are created and managed by a parent or guardian. Children
        do not create their own accounts or agree to these terms themselves.
      </p>

      <h2 style={{ fontSize: '1.1rem', marginTop: 20 }}>Subscriptions</h2>
      <p className="muted" style={{ marginTop: 8 }}>
        Subscriptions renew automatically each billing period until cancelled. You can
        cancel at any time from your account page; you will keep access until the end of
        the period you&apos;ve already paid for.
      </p>

      <h2 style={{ fontSize: '1.1rem', marginTop: 20 }}>Purchases</h2>
      <p className="muted" style={{ marginTop: 8 }}>
        Individually purchased stories are yours to keep and re-read in your library for as
        long as your account exists.
      </p>

      <h2 style={{ fontSize: '1.1rem', marginTop: 20 }}>Content</h2>
      <p className="muted" style={{ marginTop: 8 }}>
        All stories, illustrations, characters, and worlds on WonderTales Club are original
        works owned by WonderTales Club and may not be reproduced without permission.
      </p>
    </main>
  );
}
