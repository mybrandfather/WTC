'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Uploader({ folders, canUpload }: { folders: { id: string; name: string }[]; canUpload: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [folder, setFolder] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  if (!canUpload) return null;

  async function upload() {
    const file = fileRef.current?.files?.[0];
    if (!file) { setMsg('Choose a file first.'); return; }
    setBusy(true); setMsg(null);
    try {
      const res = await fetch('/api/studio/media/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, contentType: file.type, bytes: file.size, folderId: folder || null }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Upload not allowed');
      const up = await fetch(j.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!up.ok) throw new Error('Storage upload failed');
      const fin = await fetch('/api/studio/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, type: j.kind, folderId: folder || null, storagePath: j.path, bytes: file.size }),
      });
      if (!fin.ok) throw new Error((await fin.json()).error || 'Could not save record');
      setMsg('Uploaded ✓');
      if (fileRef.current) fileRef.current.value = '';
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Upload failed');
    } finally { setBusy(false); }
  }

  return (
    <div className="card">
      <h3 style={{ fontSize: '.95rem', marginBottom: 10 }}>Upload to Media Library</h3>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input ref={fileRef} type="file" accept="image/*,video/mp4,video/webm,audio/*,.pdf" style={{ fontWeight: 600 }} />
        <select value={folder} onChange={e => setFolder(e.target.value)}
          style={{ border: '2px solid var(--lilac)', borderRadius: 999, padding: '9px 16px', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
          <option value="">No folder</option>
          {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <button className="btn btn-primary" disabled={busy} onClick={upload}>{busy ? 'Uploading…' : 'Upload'}</button>
      </div>
      {msg && <p className="muted" style={{ marginTop: 8, fontWeight: 700 }}>{msg}</p>}
      <p className="muted" style={{ fontSize: '.75rem', marginTop: 6 }}>
        Standards: images WebP 80–85% · logos/icons SVG · audio .m4a 64–96kbps · video MP4 (H.264), hero loops 8–12s.
      </p>
    </div>
  );
}
