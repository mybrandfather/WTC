import { createClient } from '@/lib/supabase/server';
import { getStudioSession, can, STAGES, STAGE_LABEL, STAGE_COLOR, type Stage } from '@/lib/permissions';

export default async function StoriesPage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const { stage } = await searchParams;
  const s = await getStudioSession();
  const supabase = await createClient();

  let q = supabase
    .from('stories')
    .select('id, title, icon, stage, age_group, reading_time_min, updated_at')
    .order('updated_at', { ascending: false })
    .limit(200);
  if (stage && (STAGES as string[]).includes(stage)) q = q.eq('stage', stage);
  const { data: stories } = await q;

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <h2 style={{ fontSize: '1.1rem' }}>Stories</h2>
          {can(s, 'upload_stories') && <a className="btn btn-primary" href="/studio/stories/new">+ New Story</a>}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '14px 0' }}>
          <a href="/studio/stories" className="stage-badge" style={{ background: !stage ? 'var(--ink)' : '#C9C0DB' }}>All</a>
          {STAGES.map(st => (
            <a key={st} href={`/studio/stories?stage=${st}`} className="stage-badge" style={{ background: stage === st ? STAGE_COLOR[st] : '#C9C0DB' }}>
              {STAGE_LABEL[st]}
            </a>
          ))}
        </div>
        <table>
          <thead><tr><th>Story</th><th>Stage</th><th>Age</th><th>Read</th><th></th></tr></thead>
          <tbody>
            {(stories ?? []).map(st => (
              <tr key={st.id}>
                <td>{st.icon ?? '📖'} <strong>{st.title}</strong></td>
                <td><span className="stage-badge" style={{ background: STAGE_COLOR[st.stage as Stage] }}>{STAGE_LABEL[st.stage as Stage]}</span></td>
                <td>{st.age_group ?? '—'}</td>
                <td>{st.reading_time_min ? `${st.reading_time_min} min` : '—'}</td>
                <td><a href={`/studio/stories/${st.id}`} style={{ fontWeight: 800, color: 'var(--coral-deep)' }}>Open →</a></td>
              </tr>
            ))}
            {(stories ?? []).length === 0 && (
              <tr><td colSpan={5} className="muted">No stories here yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
