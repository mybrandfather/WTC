// Server-side event ingest. Client calls POST /api/analytics; server components
// can call track() directly. Powers funnel/cohort reporting off analytics_events.
import { createAdminClient } from '@/lib/supabase/admin';
export type EventName =
  | 'page_view' | 'product_view' | 'add_to_cart' | 'checkout_start'
  | 'purchase' | 'subscribe' | 'stream_start' | 'download' | 'signup';
export async function track(event: EventName, opts: { userId?: string; productId?: string; meta?: Record<string, unknown> } = {}) {
  await createAdminClient().from('analytics_events').insert({
    event, user_id: opts.userId ?? null, product_id: opts.productId ?? null, meta: opts.meta ?? {},
  });
}
