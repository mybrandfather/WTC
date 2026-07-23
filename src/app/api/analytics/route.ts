import { createClient } from '@/lib/supabase/server';
import { track, type EventName } from '@/lib/analytics';
import { NextResponse } from 'next/server';
export async function POST(req: Request) {
  const { event, productId, meta } = await req.json() as { event: EventName; productId?: string; meta?: Record<string, unknown> };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await track(event, { userId: user?.id, productId, meta });
  return NextResponse.json({ ok: true });
}
