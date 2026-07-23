import { createClient } from '@/lib/supabase/server';
import { getStudioSession, can, NEXT_STAGES, STAGE_LABEL, STAGE_COLOR, type Stage } from '@/lib/permissions';
import StoryEditor from './StoryEditor';

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getStudioSession();
  const supabase = await createClient();
  const { data: story } = await supabase
    .from('stories')
    .select('id, title, description, story_text, age_group, reading_time_min, icon, notes, stage, author_id, is_free, price_cents')
    .eq('id', id)
    .single();

  if (!story) return <div className="card"><p className="muted">Story not found (or you don&apos;t have access).</p></div>;

  const stage = story.stage as Stage;
  const transitions = (NEXT_STAGES[stage] ?? []).filter(t => {
    if (t.needs && !can(s, t.needs)) return false;
    // authors can submit / pull back their own drafts even without edit_stories
    if (!t.needs) return story.author_id === s.userId || can(s, 'edit_stories');
    return true;
  });

  return (
    <StoryEditor
      story={{ ...story, stage }}
      stageLabel={STAGE_LABEL[stage]}
      stageColor={STAGE_COLOR[stage]}
      transitions={transitions}
      canDelete={can(s, 'delete_stories')}
    />
  );
}
