import { getStudioSession, can } from '@/lib/permissions';
import { signOut } from '@/app/auth/actions';
import { redirect } from 'next/navigation';
import './studio.css';

export const metadata = { title: 'Creator Studio — WonderTales Club' };

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const s = await getStudioSession();
  if (!s.userId) redirect('/studio-login');
  if (!can(s, 'view_dashboard')) {
    return (
      <main className="wrap page">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <h2>Creator Studio</h2>
          <p className="muted">This account doesn&apos;t have Studio access yet. Ask the Owner to assign your role.</p>
          <form action={signOut}><button className="btn btn-soft" style={{ marginTop: 14 }}>Sign out</button></form>
        </div>
      </main>
    );
  }
  return (
    <main className="wrap page">
      <div className="studio-head">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span>{s.avatar}</span> Creator Studio
          </h1>
          <p className="muted" style={{ marginTop: 4 }}>
            Welcome back, <strong>{s.fullName || 'friend'}</strong>
          </p>
        </div>
        <span className="role-chip" style={{ background: s.roleColor }}>{s.roleName}</span>
      </div>
      <div className="dash">
        <nav className="dash-nav card" style={{ alignSelf: 'start' }}>
          <a href="/studio">Dashboard</a>
          <a href="/studio/stories">Stories</a>
          <a href="/studio/board">Publishing Board</a>
          <a href="/studio/media">Media Library</a>
          <a href="/studio/profile">Profile</a>
          <form action={signOut}>
            <button style={{ background: 'none', border: 0, cursor: 'pointer', padding: '11px 14px', fontWeight: 700, color: 'var(--ink-soft)', fontFamily: 'inherit', fontSize: 'inherit' }}>
              Log out
            </button>
          </form>
        </nav>
        <div>{children}</div>
      </div>
    </main>
  );
}
