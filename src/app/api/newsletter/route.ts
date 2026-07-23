import { subscribeNewsletter } from '@/lib/email';
import { NextResponse } from 'next/server';
import { z } from 'zod';
const schema = z.object({ email: z.string().email(), source: z.string().default('footer') });
export async function POST(req: Request) {
  const p = schema.safeParse(await req.json());
  if (!p.success) return NextResponse.json({ error: 'invalid email' }, { status: 400 });
  await subscribeNewsletter(p.data.email, p.data.source);
  return NextResponse.json({ ok: true });
}
