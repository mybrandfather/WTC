import { createAdminClient } from '@/lib/supabase/admin';
// Error logging. Sends to Sentry if configured, and always persists to error_logs
// so you have a queryable fallback that survives without a third-party dependency.
export async function logError(message: string, context: Record<string, unknown> = {}, userId?: string) {
  try {
    const Sentry = process.env.SENTRY_DSN ? await import('@sentry/nextjs') : null;
    Sentry?.captureException(new Error(message), { extra: context });
  } catch { /* ignore */ }
  try {
    await createAdminClient().from('error_logs').insert({ message, context, user_id: userId ?? null });
  } catch (e) { console.error('logError failed', e, message); }
  console.error('[wondertales]', message, context);
}
