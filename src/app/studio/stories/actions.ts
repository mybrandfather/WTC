'use server';
import { createClient } from '@/lib/supabase/server';
import { getStudioSession, can, type Stage } from '@/lib/permissions';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

const slugify = (t: string) =>
  t.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').slice(0, 80) || 'story';

export async function createStory(formData: FormData): Promise<{ error?: string } | void> {
  const s = await getStudioSession();
  if (!s.userId || !can(s, 'upload_stories')) return { error: 'You need the Upload Stories permission.' };
  const title = String(formData.get('title') || '').trim();
  if (!title) return { error: 'Title is required.' };

  const supabase = await createClient();
  const base = slugify(title);
  const slug = `${base}-${Date.now().toString(36).slice(-4)}`;
  const { data, error } = await supabase.from('stories').insert({
    title, slug,
    description: String(formData.get('description') || '') || null,
    age_group: String(formData.get('age_group') || '') || null,
    reading_time_min: Number(formData.get('reading_time_min')) || null,
    icon: String(formData.get('icon') || '📖'),
    author_id: s.userId,
  }).select('id').single();
  if (error) return { error: error.message };
  revalidatePath('/studio');
  redirect(`/studio/stories/${data.id}`);
}

export async function updateStory(id: string, formData: FormData): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const isFree = formData.get('is_free') === 'on';
  const patch: Record<string, unknown> = {
    title: String(formData.get('title') || '').trim(),
    description: String(formData.get('description') || '') || null,
    story_text: String(formData.get('story_text') || '') || null,
    age_group: String(formData.get('age_group') || '') || null,
    reading_time_min: Number(formData.get('reading_time_min')) || null,
    icon: String(formData.get('icon') || '📖'),
    notes: String(formData.get('notes') || '') || null,
    is_free: isFree,
    price_cents: isFree ? 0 : Math.round((Number(formData.get('price')) || 0) * 100),
  };
  if (!patch.title) return { error: 'Title is required.' };
  // RLS enforces: author (draft/submitted) OR edit_stories
  const { error } = await supabase.from('stories').update(patch).eq('id', id);
  if (error) return { error: error.message };
  revalidatePath(`/studio/stories/${id}`);
  revalidatePath('/studio/board');
  return { ok: true };
}

export async function deleteStory(id: string): Promise<{ error?: string } | void> {
  const s = await getStudioSession();
  if (!can(s, 'delete_stories')) return { error: 'You need the Delete Stories permission.' };
  const supabase = await createClient();
  const { error } = await supabase.from('stories').delete().eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/studio');
  redirect('/studio/stories');
}

export async function advanceStory(id: string, to: Stage, note?: string): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  // advance_story() enforces stage gates + permissions and records history
  const { error } = await supabase.rpc('advance_story', { p_story: id, p_to: to, p_note: note ?? null });
  if (error) return { error: error.message.replace(/^.*?exception:\s*/i, '') };
  revalidatePath('/studio');
  revalidatePath('/studio/board');
  revalidatePath(`/studio/stories/${id}`);
  return { ok: true };
}
