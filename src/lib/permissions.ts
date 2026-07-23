// v4 RBAC helpers — mirrors schema-v4.sql (roles + role_permissions + user_permissions).
// The database (RLS + advance_story) is the real enforcement; these drive UI/routing.
import { createClient } from '@/lib/supabase/server';

export type PermKey =
  | 'view_dashboard'
  | 'upload_stories' | 'edit_stories' | 'publish_stories' | 'delete_stories'
  | 'upload_images' | 'upload_videos' | 'manage_media'
  | 'edit_homepage' | 'manage_theme' | 'manage_categories' | 'manage_collections'
  | 'manage_users' | 'view_analytics' | 'manage_billing' | 'owner_only';

export type Stage =
  | 'draft' | 'submitted' | 'needs_review' | 'approved' | 'scheduled' | 'published' | 'archived';

export const STAGES: Stage[] = ['draft', 'submitted', 'needs_review', 'approved', 'scheduled', 'published', 'archived'];

export const STAGE_LABEL: Record<Stage, string> = {
  draft: 'Draft', submitted: 'Submitted', needs_review: 'In Review',
  approved: 'Approved', scheduled: 'Scheduled', published: 'Published', archived: 'Archived',
};

export const STAGE_COLOR: Record<Stage, string> = {
  draft: '#8E86A8', submitted: '#2E7CE9', needs_review: '#E9932E',
  approved: '#1E8C7F', scheduled: '#7C4DFF', published: '#3DA877', archived: '#B4233A',
};

// UI-level transition map (advance_story enforces the real gates in SQL)
export const NEXT_STAGES: Record<Stage, { to: Stage; label: string; needs: PermKey | null }[]> = {
  draft: [{ to: 'submitted', label: 'Submit for review', needs: null }],
  submitted: [
    { to: 'needs_review', label: 'Start review', needs: 'edit_stories' },
    { to: 'draft', label: 'Return to draft', needs: null },
  ],
  needs_review: [
    { to: 'approved', label: 'Approve', needs: 'publish_stories' },
    { to: 'draft', label: 'Request changes', needs: 'edit_stories' },
  ],
  approved: [
    { to: 'published', label: 'Publish now', needs: 'publish_stories' },
    { to: 'scheduled', label: 'Schedule', needs: 'publish_stories' },
  ],
  scheduled: [{ to: 'published', label: 'Publish now', needs: 'publish_stories' }],
  published: [{ to: 'archived', label: 'Archive', needs: 'publish_stories' }],
  archived: [{ to: 'draft', label: 'Restore to draft', needs: 'edit_stories' }],
};

export type StudioSession = {
  userId: string | null;
  fullName: string;
  avatar: string;
  roleKey: string | null;
  roleName: string;
  roleColor: string;
  suspended: boolean;
  perms: Set<string>;
};

const EMPTY: StudioSession = {
  userId: null, fullName: '', avatar: '📖', roleKey: null,
  roleName: '', roleColor: '#8E86A8', suspended: false, perms: new Set(),
};

export async function getStudioSession(): Promise<StudioSession> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return EMPTY;

  const { data: p } = await supabase
    .from('profiles')
    .select('full_name, avatar, suspended, role_id, roles ( key, name, color )')
    .eq('id', user.id)
    .single();

  if (!p || !p.role_id) return { ...EMPTY, userId: user.id, fullName: p?.full_name ?? '' };
  const role = (Array.isArray(p.roles) ? p.roles[0] : p.roles) as { key: string; name: string; color: string } | null;

  const [{ data: rolePerms }, { data: userPerms }] = await Promise.all([
    supabase.from('role_permissions').select('permission_key').eq('role_id', p.role_id),
    supabase.from('user_permissions').select('permission_key, enabled').eq('user_id', user.id),
  ]);

  const perms = new Set<string>((rolePerms ?? []).map(r => r.permission_key));
  for (const up of userPerms ?? []) up.enabled ? perms.add(up.permission_key) : perms.delete(up.permission_key);
  if (role?.key === 'owner') (['view_dashboard','upload_stories','edit_stories','publish_stories','delete_stories','upload_images','upload_videos','manage_media','edit_homepage','manage_theme','manage_categories','manage_collections','manage_users','view_analytics','manage_billing','owner_only'] as PermKey[]).forEach(k => perms.add(k));

  return {
    userId: user.id,
    fullName: p.full_name ?? '',
    avatar: p.avatar ?? '📖',
    roleKey: role?.key ?? null,
    roleName: role?.name ?? '',
    roleColor: role?.color ?? '#8E86A8',
    suspended: !!p.suspended,
    perms,
  };
}

export const can = (s: StudioSession, key: PermKey) => !s.suspended && s.perms.has(key);
