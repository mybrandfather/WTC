import type { MetadataRoute } from 'next';
import { createClient } from '@/lib/supabase/server';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL!;
  const supabase = await createClient();
  const [{ data: products }, { data: series }, { data: characters }] = await Promise.all([
    supabase.from('live_products').select('slug,updated_at'),
    supabase.from('series').select('slug'),
    supabase.from('characters').select('slug'),
  ]);
  const w = (path: string, p = 0.7) => ({ url: `${site}${path}`, lastModified: new Date(), changeFrequency: 'weekly' as const, priority: p });
  return [
    w('', 1), w('/shop'), w('/plans'), w('/about'), w('/contact'),
    ...(products ?? []).map(p => ({ url: `${site}/shop/${p.slug}`, lastModified: new Date(p.updated_at), changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...(series ?? []).map(s => w(`/series/${s.slug}`, 0.6)),
    ...(characters ?? []).map(c => w(`/characters/${c.slug}`, 0.6)),
  ];
}
