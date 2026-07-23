import { createClient } from '@/lib/supabase/server';
import { getStudioSession, can, STAGES, STAGE_LABEL, STAGE_COLOR, NEXT_STAGES, type Stage } from '@/lib/permissions';
import KanbanCard from './KanbanCard';

export default async function BoardPage() {
  const s = await getStudioSession();
  const supabase = await createClient();
  const { data: stories } = await supabase
    .from('stories')
    .select('id, title, icon, stage, age_group, author_id, updated_at')
    .order('updated_at', { ascending: false })
    .limit(300);

  type StoryRow = NonNullable<typeof stories>[number];
  const byStage = {} as Record<Stage, StoryRow[]>;
  for (const st of STAGES) byStage[st] = [];
  for (const st of stories ?? []) byStage[st.stage as Stage]?.push(st);

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: '1.1rem' }}>Publishing Board</h2>
        <p className="muted" style={{ marginTop: 4 }}>Draft → Submitted → In Review → Approved → Scheduled → Published → Archived. Every move is recorded in the story&apos;s history.</p>
      </div>
      <div className="kanban">
        {STAGES.map(st => (
          <div className="kanban-col" key={st}>
            <h3>
              <span className="stage-badge" style={{ background: STAGE_COLOR[st] }}>{STAGE_LABEL[st]}</span>
              <span className="kanban-count">{byStage[st].length}</span>
            </h3>
            {byStage[st].map(story => {
              const transitions = (NEXT_STAGES[st] ?? []).filter(t => {
                if (t.needs && !can(s, t.needs)) return false;
                if (!t.needs) return story.author_id === s.userId || can(s, 'edit_stories');
                return true;
              }).map(({ to, label }) => ({ to, label }));
              return (
                <KanbanCard key={story.id} id={story.id} title={story.title} icon={story.icon ?? '📖'}
                  meta={story.age_group ? `Ages ${story.age_group}` : '—'} transitions={transitions} />
              );
            })}
            {byStage[st].length === 0 && <p className="muted" style={{ fontSize: '.78rem' }}>Empty</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
