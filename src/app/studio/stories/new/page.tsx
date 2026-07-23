'use client';
import { useState } from 'react';
import { createStory } from '../actions';

export default function NewStory() {
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="card" style={{ maxWidth: 620 }}>
      <h2 style={{ fontSize: '1.1rem', marginBottom: 14 }}>New Story ✨</h2>
      {error && <p className="error">{error}</p>}
      <form action={async (fd) => { const r = await createStory(fd); if (r?.error) setError(r.error); }}>
        <div className="field"><label>Title</label><input name="title" required maxLength={140} placeholder="The Lantern in the Old Oak" /></div>
        <div className="field"><label>Short description</label><input name="description" maxLength={280} placeholder="One or two sentences parents will see" /></div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          <div className="field"><label>Age group</label>
            <input name="age_group" list="wt-ages" placeholder="4–7" />
            <datalist id="wt-ages"><option value="2–5" /><option value="4–7" /><option value="6–9" /><option value="8–12" /></datalist>
          </div>
          <div className="field"><label>Reading time (min)</label><input name="reading_time_min" type="number" min={1} max={60} placeholder="8" /></div>
          <div className="field"><label>Cover emoji</label><input name="icon" defaultValue="📖" maxLength={4} /></div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="field"><label><input type="checkbox" name="is_free" defaultChecked style={{ width: 'auto', marginRight: 6 }} />Free to read</label></div>
          <div className="field"><label>Price (if paid)</label><input name="price" type="number" step="0.01" min="0" placeholder="2.99" /></div>
        </div>
        <button className="btn btn-primary" style={{ width: '100%' }}>Create draft</button>
        <p className="muted" style={{ textAlign: 'center' }}>New stories start in <strong>Draft</strong> and enter the publishing pipeline.</p>
      </form>
    </div>
  );
}
