import type { Metadata } from 'next';
import ContactForm from './ContactForm';

export const metadata: Metadata = { title: 'Contact Us' };

export default function ContactPage() {
  return (
    <main className="wrap page" style={{ textAlign: 'center' }}>
      <span className="eyebrow">Contact Us</span>
      <h1>We&apos;d Love to Hear From You</h1>
      <p className="muted" style={{ maxWidth: 480, margin: '10px auto 28px' }}>
        Questions about a story, your subscription, or something else entirely — send us a
        note and a real person will reply.
      </p>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <ContactForm />
      </div>
    </main>
  );
}
