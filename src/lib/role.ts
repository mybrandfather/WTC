import { createClient } from '@/lib/supabase/server';
import type { StaffRole } from '@/lib/rbac';
export async function getSessionRole(): Promise<{ userId: string | null; role: StaffRole | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { userId: null, role: null };
  const { data } = await supabase.from('profiles').select('staff_role').eq('id', user.id).single();
  return { userId: user.id, role: (data?.staff_role as StaffRole) ?? null };
}
