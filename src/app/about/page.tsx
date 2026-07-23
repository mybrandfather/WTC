import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'About Us' };

export default function AboutPage() {
  return (
    <main className="wrap page" style={{ maxWidth: 720 }}>
      <span className="eyebrow">About Us</span>
      <h1>A Publishing Company, Not an App</h1>
      <p className="muted" style={{ marginTop: 14, fontSize: '1.05rem', lineHeight: 1.8 }}>
        WonderTales Club is a family-run children&apos;s publishing house. Every story that
        reaches your child has been written, illustrated, and reviewed by a real person on
        our creative team — never generated on the fly and never published without a human
        editor&apos;s approval.
      </p>
      <p className="muted" style={{ marginTop: 14, fontSize: '1.05rem', lineHeight: 1.8 }}>
        We organize our stories into recurring worlds and characters — places children come
        to know and ask for by name — because we believe the best children&apos;s literature
        rewards children for coming back.
      </p>
      <div className="card" style={{ marginTop: 28 }}>
        <h2 style={{ fontSize: '1.1rem', marginBottom: 10 }}>What we promise parents</h2>
        <ul style={{ lineHeight: 2, paddingLeft: 20 }}>
          <li>No ads, ever, on any page your child sees.</li>
          <li>No autoplay, no infinite scroll, no engagement tricks.</li>
          <li>No data sold to third parties — your family&apos;s reading habits stay private.</li>
          <li>Every story reviewed by a human editor before publication.</li>
        </ul>
      </div>
    </main>
  );
}
