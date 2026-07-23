import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStudioSession, can } from '@/lib/permissions';

const BUCKET = 'media';
const MAX_BYTES = 50 * 1024 * 1024; // 50MB — Supabase Free friendly

function kindOf(contentType: string): 'image' | 'video' | 'audio' | 'pdf' | null {
  if (contentType.startsWith('image/')) return 'image';
  if (contentType.startsWith('video/')) return 'video';
  if (contentType.startsWith('audio/')) return 'audio';
  if (contentType === 'application/pdf') return 'pdf';
  return null;
}

export async function POST(req: Request) {
  const s = await getStudioSession();
  if (!s.userId || !can(s, 'view_dashboard')) return NextResponse.json({ error: 'Not authorized' }, { status: 403 });

  const { filename, contentType, bytes } = await req.json();
  const kind = kindOf(String(contentType || ''));
  if (!kind) return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
  if (Number(bytes) > MAX_BYTES) return NextResponse.json({ error: 'File too large (50MB max)' }, { status: 400 });

  const needed = kind === 'image' ? can(s, 'upload_images')
    : kind === 'video' ? can(s, 'upload_videos')
    : can(s, 'manage_media'); // audio + pdf
  if (!needed && !can(s, 'manage_media')) return NextResponse.json({ error: `You don't have permission to upload ${kind}s` }, { status: 403 });

  const safe = String(filename || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const path = `${kind}s/${Date.now().toString(36)}-${safe}`;

  const admin = createAdminClient();
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ uploadUrl: data.signedUrl, path, kind });
}
