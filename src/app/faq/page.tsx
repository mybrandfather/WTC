import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Frequently Asked Questions' };

const FAQS: [string, string][] = [
  ['Is WonderTales Club safe for my child?', 'Yes. There are no ads anywhere on child-facing pages, no autoplay, no chat or comments, and no way for a child to enter open text. Every story is reviewed by a human editor before it is published.'],
  ['How is a subscription different from buying a story?', 'A subscription gives unlimited online access to every story and audiobook in the library for as long as you\u2019re subscribed. Buying a story individually means you own it permanently, even if you never subscribe.'],
  ['Can I cancel anytime?', 'Yes — there are no contracts. You can cancel from your account page at any time, and you\u2019ll keep access until the end of your current billing period.'],
  ['How many children can use one account?', 'The Story Explorer plan includes 1 child profile and the Family plan includes 3. You can add more children to either plan for a small additional monthly fee per child.'],
  ['Do you sell or share my data?', 'No. We do not sell data to advertisers or third parties, and there are no tracking scripts on any page your child uses.'],
  ['Who writes and illustrates the stories?', 'Our in-house creative team writes, illustrates, and reviews every story before publication — nothing is auto-generated and published without human review.'],
];

export default function FAQPage() {
  return (
    <main className="wrap page" style={{ maxWidth: 720 }}>
      <span className="eyebrow">FAQ</span>
      <h1>Frequently Asked Questions</h1>
      <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {FAQS.map(([q, a]) => (
          <div className="card" key={q}>
            <h2 style={{ fontSize: '1.02rem', marginBottom: 6 }}>{q}</h2>
            <p className="muted">{a}</p>
          </div>
        ))}
      </div>
      <p className="muted" style={{ marginTop: 28, textAlign: 'center' }}>
        Still have a question? <a href="/contact" style={{ color: 'var(--coral-deep)', fontWeight: 700 }}>Contact us →</a>
      </p>
    </main>
  );
}
