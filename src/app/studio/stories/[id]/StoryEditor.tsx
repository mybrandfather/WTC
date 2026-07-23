'use client';
import { useState, useTransition } from 'react';
import { updateStory, deleteStory, advanceStory } from '../actions';
import type { Stage, PermKey } from '@/lib/permissions';

type Transition = { to: Stage; label: string; needs: PermKey | null };
type Story = {
  id: string; title: string; description: string | null; story_text: string | null;
  age_group: string | null; reading_time_min: number | null; icon: string | null;
  notes: string | null; stage: Stage; is_free: boolean; price_cents: number;
};

export default function StoryEditor({
  story, stageLabel, stageColor, transitions, canDelete,
}: {
  story: Story; stageLabel: string; stageColor: string;
  transitions: Transition[]; canDelete: boolean;
}) {
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <h2 style={{ fontSize: '1.1rem' }}>{story.icon ?? '📖'} {story.title}</h2>
          <span className="stage-badge" style={{ background: stageColor }}>{stageLabel}</span>
        </div>
        {transitions.length > 0 && (
          <div className="kc-actions" style={{ marginTop: 12 }}>
            {transitions.map(t => (
              <button key={t.to} disabled={pending} onClick={() => start(async () => {
                const r = await advanceStory(story.id, t.to);
                setMsg(r.error ? { kind: 'err', text: r.error } : { kind: 'ok', text: `Moved to ${t.label}` });
              })}>{t.label}</button>
            ))}
          </div>
        )}
      </div>

      {msg && <p className={msg.kind === 'err' ? 'error' : 'muted'} style={msg.kind === 'ok' ? { color: 'var(--teal)', fontWeight: 700 } : undefined}>{msg.text}</p>}

      <form className="card" action={async (fd) => {
        const r = await updateStory(story.id, fd);
        setMsg(r.error ? { kind: 'err', text: r.error } : { kind: 'ok', text: 'Saved ✓' });
      }}>
        <div className="field"><label>Title</label><input name="title" defaultValue={story.title} required maxLength={140} /></div>
        <div className="field"><label>Short description</label><input name="description" defaultValue={story.description ?? ''} maxLength={280} /></div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          <div className="field"><label>Age group</label><input name="age_group" defaultValue={story.age_group ?? ''} /></div>
          <div className="field"><label>Reading time (min)</label><input name="reading_time_min" type="number" min={1} max={60} defaultValue={story.reading_time_min ?? ''} /></div>
          <div className="field"><label>Cover emoji</label><input name="icon" defaultValue={story.icon ?? '📖'} maxLength={4} /></div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="field"><label><input type="checkbox" name="is_free" defaultChecked={story.is_free} style={{ width: 'auto', marginRight: 6 }} />Free to read</label></div>
          <div className="field"><label>Price ($, if paid)</label><input name="price" type="number" step="0.01" min="0" defaultValue={story.is_free ? '' : (story.price_cents / 100).toFixed(2)} /></div>
        </div>
        <div className="field"><label>Story text</label>
          <textarea name="story_text" defaultValue={story.story_text ?? ''} rows={14}
            style={{ width: '100%', border: '2px solid var(--lilac)', borderRadius: 12, padding: '12px 15px', fontFamily: 'var(--font-body)', fontWeight: 600, lineHeight: 1.8 }}
            placeholder="Write the story here — structured text is the primary reading experience." />
        </div>
        <div className="field"><label>Internal notes</label>
          <textarea name="notes" defaultValue={story.notes ?? ''} rows={3}
            style={{ width: '100%', border: '2px solid var(--lilac)', borderRadius: 12, padding: '12px 15px', fontFamily: 'var(--font-body)', fontWeight: 600 }}
            placeholder="Editor notes, illustration direction, series placement…" />
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-primary">Save changes</button>
          {canDelete && (
            <button type="button" className="btn btn-soft" disabled={pending} onClick={() => {
              if (confirm('Delete this story? This cannot be undone.')) start(async () => { const r = await deleteStory(story.id); if (r?.error) setMsg({ kind: 'err', text: r.error }); });
            }}>Delete</button>
          )}
        </div>
      </form>
    </div>
  );
}
