'use server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { enqueueWelcome } from '@/lib/email';
import { track } from '@/lib/analytics';

const SITE = process.env.NEXT_PUBLIC_SITE_URL!;
const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  full_name: z.string().min(1),
  marketing_optin: z.boolean().optional(),
  parental_consent: z.literal(true, { errorMap: () => ({ message: 'Parental consent is required' }) }),
});

export async function signUp(formData: FormData) {
  const parsed = signupSchema.safeParse({
    email: formData.get('email'), password: formData.get('password'),
    full_name: formData.get('full_name'),
    marketing_optin: formData.get('marketing_optin') === 'on',
    parental_consent: formData.get('parental_consent') === 'on',
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email, password: parsed.data.password,
    options: {
      emailRedirectTo: `${SITE}/auth/callback?next=/account`,
      data: { full_name: parsed.data.full_name, marketing_optin: parsed.data.marketing_optin },
    },
  });
  if (error) return { error: error.message };

  if (data.user) {
    const h = await headers();
    await createAdminClient().from('consent_records').insert({
      parent_id: data.user.id, method: 'email_plus', scope: 'account_creation',
      ip: h.get('x-forwarded-for')?.split(',')[0] ?? null, user_agent: h.get('user-agent') ?? null,
    });
    await track('signup', { userId: data.user.id });
    if (parsed.data.marketing_optin) await enqueueWelcome(parsed.data.email);
  }
  return { ok: true, needsVerification: !data.session };
}

export async function logIn(formData: FormData) {
  const supabase = await createClient();
  // Accept either a real email (standard /login form) OR a profile id
  // (Studio account-picker form) — the id is resolved to an email
  // server-side only, so the client never needs to know or transmit it.
  let email = String(formData.get('email') || '');
  const profileId = String(formData.get('profile_id') || '');
  if (!email && profileId) {
    const admin = createAdminClient();
    const { data: p } = await admin.from('profiles').select('email').eq('id', profileId).single();
    if (!p) return { error: 'Account not found.' };
    email = p.email;
  }
  const { error } = await supabase.auth.signInWithPassword({
    email, password: String(formData.get('password')),
  });
  if (error) return { error: error.message };
  const next = String(formData.get('next') || '');
  if (next) redirect(next);
  // route staff to their dashboard, customers to account
  const { data: { user } } = await supabase.auth.getUser();
  const { data: p } = await supabase.from('profiles').select('staff_role').eq('id', user!.id).single();
  const { homeForRole } = await import('@/lib/rbac');
  redirect(homeForRole(p?.staff_role as never));
}

export async function requestReset(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(String(formData.get('email')), {
    redirectTo: `${SITE}/update-password`,
  });
  return error ? { error: error.message } : { ok: true };
}

export async function updatePassword(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: String(formData.get('password')) });
  if (error) return { error: error.message };
  redirect('/account');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}
