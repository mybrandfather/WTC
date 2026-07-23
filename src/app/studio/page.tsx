import { createClient } from '@/lib/supabase/server';
import { getStudioSession, can, STAGES, STAGE_LABEL, STAGE_COLOR, type Stage } from '@/lib/permissions';

export default async function StudioDashboard() {
  const s = await getStudioSession();
  const supabase = await createClient();

  const [{ data: stages }, { data: recent }] = await Promise.all([
    supabase.from('stories').select('stage'),
    supabase
      .from('story_stage_history')
      .select('to_stage, changed_at:created_at, stories ( title, icon )')
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  const counts: Record<string, number> = {};
  for (const r of stages ?? []) counts[r.stage] = (counts[r.stage] ?? 0) + 1;
  const total = (stages ?? []).length;

  return (
    <div>
      <div className="stat-row">
        <div className="stat-card"><div className="st-num">{total}</div><div className="st-label">Total Stories</div></div>
        {(['draft', 'needs_review', 'published'] as Stage[]).map(st => (
          <div className="stat-card" key={st}>
            <div className="st-num" style={{ color: STAGE_COLOR[st] }}>{counts[st] ?? 0}</div>
            <div className="st-label">{STAGE_LABEL[st]}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <h2 style={{ fontSize: '1.1rem', marginBottom: 12 }}>Pipeline at a glance</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {STAGES.map(st => (
            <a key={st} href={`/studio/board`} className="stage-badge" style={{ background: STAGE_COLOR[st] }}>
              {STAGE_LABEL[st]} · {counts[st] ?? 0}
            </a>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: '1.1rem', marginBottom: 12 }}>Recent activity</h2>
        {(recent ?? []).length === 0 && <p className="muted">No workflow activity yet. Create your first story to get started! ✨</p>}
        <table>
          <tbody>
            {(recent ?? []).map((r, i) => {
              const story = (Array.isArray(r.stories) ? r.stories[0] : r.stories) as { title: string; icon: string } | null;
              return (
                <tr key={i}>
                  <td>{story?.icon ?? '📖'} <strong>{story?.title ?? 'Story'}</strong></td>
                  <td><span className="stage-badge" style={{ background: STAGE_COLOR[r.to_stage as Stage] ?? '#8E86A8' }}>{STAGE_LABEL[r.to_stage as Stage] ?? r.to_stage}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {can(s, 'upload_stories') && (
        <a className="btn btn-primary" href="/studio/stories/new">+ New Story</a>
      )}
    </div>
  );
}
