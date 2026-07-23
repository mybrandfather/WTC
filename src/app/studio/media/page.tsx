import { createClient } from '@/lib/supabase/server';
import { getStudioSession, can } from '@/lib/permissions';
import Uploader from './Uploader';

const KIND_ICON: Record<string, string> = { image: '🖼️', video: '🎬', audio: '🎧', pdf: '📄' };

export default async function MediaPage({ searchParams }: { searchParams: Promise<{ folder?: string }> }) {
  const { folder } = await searchParams;
  const s = await getStudioSession();
  const supabase = await createClient();

  const [{ data: folders }, assetsRes] = await Promise.all([
    supabase.from('media_folders').select('id, name').order('name'),
    (() => {
      let q = supabase.from('media_assets')
        .select('id, filename, type, bytes, folder_id, created_at')
        .is('replaced_at', null)
        .order('created_at', { ascending: false })
        .limit(120);
      if (folder) q = q.eq('folder_id', folder);
      return q;
    })(),
  ]);
  const assets = assetsRes.data ?? [];
  const canUpload = can(s, 'upload_images') || can(s, 'upload_videos') || can(s, 'manage_media');

  return (
    <div>
      <Uploader folders={folders ?? []} canUpload={canUpload} />
      <div className="card">
        <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: 18 }}>
          <nav className="folder-list">
            <a href="/studio/media" className={!folder ? 'active' : ''}>All files</a>
            {(folders ?? []).map(f => (
              <a key={f.id} href={`/studio/media?folder=${f.id}`} className={folder === f.id ? 'active' : ''}>📁 {f.name}</a>
            ))}
          </nav>
          <div>
            <div className="media-grid">
              {assets.map(a => (
                <div className="media-tile" key={a.id}>
                  <div className="mt-preview">{KIND_ICON[a.type] ?? '📦'}</div>
                  <div className="mt-body">
                    <div className="mt-kind">{a.type} · {(a.bytes / 1024).toFixed(0)} KB</div>
                    {a.filename}
                  </div>
                </div>
              ))}
            </div>
            {assets.length === 0 && <p className="muted">No media here yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
