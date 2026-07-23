'use client';
import { useState, useTransition } from 'react';
import { advanceStory } from '../stories/actions';
import type { Stage } from '@/lib/permissions';

export default function KanbanCard({
  id, title, icon, meta, transitions,
}: {
  id: string; title: string; icon: string; meta: string;
  transitions: { to: Stage; label: string }[];
}) {
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="kanban-card" style={pending ? { opacity: 0.5 } : undefined}>
      <div className="kc-title"><span>{icon}</span><a href={`/studio/stories/${id}`}>{title}</a></div>
      <div className="kc-meta">{meta}</div>
      {err && <div className="kc-meta" style={{ color: 'var(--coral-deep)', fontWeight: 800 }}>{err}</div>}
      <div className="kc-actions">
        {transitions.map(t => (
          <button key={t.to} disabled={pending} onClick={() => start(async () => {
            setErr(null);
            const r = await advanceStory(id, t.to);
            if (r.error) setErr(r.error);
          })}>{t.label}</button>
        ))}
      </div>
    </div>
  );
}
