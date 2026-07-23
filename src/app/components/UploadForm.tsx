'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
type Opt = { id: string; name?: string; title?: string };
export default function UploadForm({ type, characters, series }: { type?: string; characters: Opt[]; series: Opt[] }) {
  const [f, setF] = useState({ title: '', description: '', price: '4.99', sale: '', age_group: 'ages_4_7', reading_level: '', narrator: '', difficulty: '', series_id: '' });
  const [chars, setChars] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  function set(k: string, v: string) { setF(s => ({ ...s, [k]: v })); }
  async function submit() {
    setErr(null);
    const body = {
      title: f.title, description: f.description,
      price_cents: Math.round(parseFloat(f.price || '0') * 100),
      sale_cents: f.sale ? Math.round(parseFloat(f.sale) * 100) : null,
      age_group: f.age_group, reading_level: f.reading_level || undefined,
      narrator: f.narrator || undefined, difficulty: f.difficulty || undefined,
      series_id: f.series_id || null, character_ids: chars,
    };
    const r = await fetch('/api/studio/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok) return setErr(d.error);
    router.push('/studio'); // file upload happens on the product page via signed upload URLs
  }
  return (
    <div>
      {err && <p className="error">{err}</p>}
      <div className="field"><label>Title</label><input value={f.title} onChange={e => set('title', e.target.value)} /></div>
      <div className="field"><label>Description</label><textarea rows={3} value={f.description} onChange={e => set('description', e.target.value)} /></div>
      <div style={{ display: 'flex', gap: 10 }}>
        <div className="field" style={{ flex: 1 }}><label>Price ($)</label><input type="number" step="0.01" value={f.price} onChange={e => set('price', e.target.value)} /></div>
        <div className="field" style={{ flex: 1 }}><label>Sale ($)</label><input type="number" step="0.01" value={f.sale} onChange={e => set('sale', e.target.value)} /></div>
      </div>
      <div className="field"><label>Age group</label><input value={f.age_group} onChange={e => set('age_group', e.target.value)} /></div>
      {type === 'story_book' && <div className="field"><label>Reading level</label><input value={f.reading_level} onChange={e => set('reading_level', e.target.value)} /></div>}
      {type === 'audiobook' && <div className="field"><label>Narrator</label><input value={f.narrator} onChange={e => set('narrator', e.target.value)} /></div>}
      {type === 'puzzle_book' && <div className="field"><label>Difficulty</label><input value={f.difficulty} onChange={e => set('difficulty', e.target.value)} /></div>}
      <div className="field"><label>Series (optional)</label><select value={f.series_id} onChange={e => set('series_id', e.target.value)}><option value="">— none —</option>{series.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select></div>
      <div className="field"><label>Characters</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{characters.map(c => (
          <label key={c.id} className="checkbox-row" style={{ margin: 0 }}><input type="checkbox" checked={chars.includes(c.id)} onChange={e => setChars(p => e.target.checked ? [...p, c.id] : p.filter(x => x !== c.id))} /> {c.name}</label>
        ))}</div>
      </div>
      <button className="btn btn-primary" onClick={submit} disabled={!f.title}>Create draft</button>
      <p className="muted">After creating the draft, open it to upload the EPUB/PDF/MP3/ZIP via secure signed URLs, then move it through the workflow to “Pending Approval”.</p>
    </div>
  );
}
