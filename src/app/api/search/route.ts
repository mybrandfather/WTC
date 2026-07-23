import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get('q')?.trim();
  if (!q) return NextResponse.json({ results: [] });
  const supabase = await createClient();
  const { data } = await supabase.rpc('search_products', { q });
  return NextResponse.json({ results: data ?? [] });
}
