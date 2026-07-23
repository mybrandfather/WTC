import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getStudioSession, can } from '@/lib/permissions';

export async function POST(req: Request) {
  const s = await getStudioSession();
  if (!s.userId || !can(s, 'view_dashboard')) return NextResponse.json({ error: 'Not authorized' }, { status: 403 });

  const { filename, type, folderId, storagePath, bytes } = await req.json();
  if (!filename || !type || !storagePath) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

  const supabase = await createClient(); // RLS applies
  const { data, error } = await supabase.from('media_assets').insert({
    filename: String(filename).slice(0, 200),
    type,
    folder_id: folderId || null,
    bucket: 'media',
    storage_path: storagePath,
    bytes: Number(bytes) || 0,
    uploaded_by: s.userId,
  }).select('id').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ id: data.id });
}
