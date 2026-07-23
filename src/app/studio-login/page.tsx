'use client';
import { useEffect, useState } from 'react';
import { logIn } from '@/app/auth/actions';

type Member = { id: string; name: string; avatar: string; roleName: string; roleColor: string };

export default function StudioLogin() {
  const [team, setTeam] = useState<Member[]>([]);
  const [selected, setSelected] = useState<Member | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/studio/team')
      .then(r => r.json())
      .then(j => setTeam(j.team ?? []))
      .finally(() => setLoaded(true));
  }, []);

  return (
    <main className="wrap page" style={{ maxWidth: 880 }}>
      <div style={{ textAlign: 'center', marginBottom: 8 }}>
        <span className="eyebrow">WonderTales Club</span>
        <h1>Creator Studio</h1>
        <p className="muted">Who&apos;s working on stories today?</p>
      </div>

      {!selected && (
        <>
          <div className="picker-grid">
            {team.map(m => (
              <button key={m.id} className="picker-card" onClick={() => { setSelected(m); setError(null); }}
                style={{ font: 'inherit' }}>
                <div className="pk-avatar">{m.avatar}</div>
                <div className="pk-name">{m.name}</div>
                <span className="stage-badge" style={{ background: m.roleColor, marginTop: 6 }}>{m.roleName}</span>
              </button>
            ))}
          </div>
          {loaded && team.length === 0 && (
            <div className="auth-card" style={{ textAlign: 'center' }}>
              <p className="muted">No team accounts found yet. Sign in directly below, or run the team seed in Supabase first.</p>
              <a className="btn btn-soft" href="/login?next=/studio" style={{ marginTop: 10 }}>Sign in with email</a>
            </div>
          )}
        </>
      )}

      {selected && (
        <form className="auth-card" action={async (fd) => { const r = await logIn(fd); if (r?.error) setError(r.error); }}>
          <div style={{ textAlign: 'center', marginBottom: 14 }}>
            <div className="pk-avatar" style={{ fontSize: '2.6rem' }}>{selected.avatar}</div>
            <h2 style={{ margin: '4px 0' }}>{selected.name}</h2>
            <span className="stage-badge" style={{ background: selected.roleColor }}>{selected.roleName}</span>
          </div>
          {error && <p className="error">{error}</p>}
          {/* Only the opaque profile id is sent — never the email. logIn()
              resolves it to a real email server-side. See auth/actions.ts. */}
          <input type="hidden" name="profile_id" value={selected.id} />
          <input type="hidden" name="next" value="/studio" />
          <div className="field"><label>Password</label><input type="password" name="password" required autoFocus /></div>
          <button className="btn btn-primary" style={{ width: '100%' }}>Enter the Studio ✨</button>
          <p className="muted" style={{ textAlign: 'center' }}>
            <button type="button" onClick={() => setSelected(null)} style={{ background: 'none', border: 0, cursor: 'pointer', color: 'var(--ink-soft)', fontWeight: 700, font: 'inherit' }}>← Choose someone else</button>
          </p>
        </form>
      )}
    </main>
  );
}
