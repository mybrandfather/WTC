import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

// Public, unauthenticated: powers the Studio account picker.
// SECURITY FIX (found during launch-prep review): the previous version
// selected and returned each team member's real email address to anyone on
// the internet who hit this endpoint — the code comment claimed otherwise,
// but the response body genuinely contained `email`. Fixed: this now returns
// only `id` (the profile's UUID — not guessable, safe to expose), display
// name, avatar, and role. The real email is resolved server-side, only after
// a specific person is selected, by the new /api/studio/team/login-email route.
export async function GET() {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('profiles')
    .select('id, full_name, avatar, roles ( name, color, sort_order )')
    .not('role_id', 'is', null)
    .eq('suspended', false);
  if (error) return NextResponse.json({ team: [] });

  const team = (data ?? [])
    .map(p => {
      const role = (Array.isArray(p.roles) ? p.roles[0] : p.roles) as { name: string; color: string; sort_order: number } | null;
      return {
        id: p.id as string,
        name: (p.full_name as string) || 'Team member',
        avatar: (p.avatar as string) || '📖',
        roleName: role?.name ?? 'Team',
        roleColor: role?.color ?? '#8E86A8',
        sort: role?.sort_order ?? 99,
      };
    })
    .sort((a, b) => a.sort - b.sort);
  return NextResponse.json({ team });
}
