import { getStudioSession } from '@/lib/permissions';

const GROUPS: Record<string, string> = {
  view_dashboard: 'General', upload_stories: 'Stories', edit_stories: 'Stories',
  publish_stories: 'Stories', delete_stories: 'Stories', upload_images: 'Media',
  upload_videos: 'Media', manage_media: 'Media', edit_homepage: 'Website',
  manage_theme: 'Website', manage_categories: 'Website', manage_collections: 'Website',
  manage_users: 'Admin', view_analytics: 'Admin', manage_billing: 'Admin', owner_only: 'Admin',
};

export default async function ProfilePage() {
  const s = await getStudioSession();
  const perms = [...s.perms].sort((a, b) => (GROUPS[a] ?? '').localeCompare(GROUPS[b] ?? '') || a.localeCompare(b));
  return (
    <div className="card" style={{ maxWidth: 560 }}>
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <div style={{ fontSize: '3rem' }}>{s.avatar}</div>
        <h2 style={{ margin: '6px 0 2px' }}>{s.fullName}</h2>
        <span className="role-chip" style={{ background: s.roleColor }}>{s.roleName}</span>
      </div>
      <h3 style={{ fontSize: '.95rem', marginBottom: 8 }}>Your permissions</h3>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {perms.map(p => (
          <span key={p} className="stage-badge" style={{ background: 'var(--sky-mid)' }}>{p.replace(/_/g, ' ')}</span>
        ))}
        {perms.length === 0 && <p className="muted">No permissions assigned yet.</p>}
      </div>
      <p className="muted" style={{ marginTop: 14 }}>Roles and permissions are managed by the Owner. The database enforces every rule — the Studio only shows you what you can actually do.</p>
    </div>
  );
}
