// Email + lifecycle automation. Uses Resend for transactional/marketing sends and
// the email_jobs table as a durable queue for the welcome sequence & coupon drops.
import { createAdminClient } from '@/lib/supabase/admin';

const FROM = process.env.EMAIL_FROM || 'WonderTales <hello@wondertales.com>';

export async function sendEmail(to: string, subject: string, html: string) {
  if (!process.env.RESEND_API_KEY) { console.warn('RESEND_API_KEY missing; skipping', subject); return; }
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to, subject, html }),
  });
}

// Enqueue the welcome sequence: welcome_1 now, welcome_2 in 2 days, coupon_10 in 5 days.
export async function enqueueWelcome(email: string) {
  const admin = createAdminClient();
  const now = Date.now();
  await admin.from('email_jobs').insert([
    { to_email: email, template: 'welcome_1', send_at: new Date(now).toISOString() },
    { to_email: email, template: 'welcome_2', send_at: new Date(now + 2 * 864e5).toISOString() },
    { to_email: email, template: 'coupon_10', send_at: new Date(now + 5 * 864e5).toISOString() },
  ]);
}

export async function subscribeNewsletter(email: string, source: string) {
  const admin = createAdminClient();
  await admin.from('newsletter_subscribers').upsert({ email, source }, { onConflict: 'email' });
  await enqueueWelcome(email);
}
