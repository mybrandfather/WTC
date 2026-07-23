// Canonical role model + permission helpers (mirrors the RLS in schema-v3.sql).
// RLS is the real enforcement; these helpers drive UI/route decisions.
export type StaffRole =
  | 'super_admin' | 'content_manager'
  | 'book_creator' | 'audiobook_creator' | 'puzzle_creator' | 'sticker_creator';

export const CREATOR_ROLES: StaffRole[] = ['book_creator', 'audiobook_creator', 'puzzle_creator', 'sticker_creator'];
export const STAFF_ROLES: StaffRole[] = ['super_admin', 'content_manager', ...CREATOR_ROLES];

export const ROLE_LABEL: Record<StaffRole, string> = {
  super_admin: 'Super Admin', content_manager: 'Content Manager',
  book_creator: 'Book Creator', audiobook_creator: 'Audiobook Creator',
  puzzle_creator: 'Puzzle Creator', sticker_creator: 'Sticker Creator',
};

// each creator role owns exactly one product type
export const ROLE_PRODUCT_TYPE: Partial<Record<StaffRole, 'story_book' | 'audiobook' | 'puzzle_book' | 'sticker_pack'>> = {
  book_creator: 'story_book', audiobook_creator: 'audiobook',
  puzzle_creator: 'puzzle_book', sticker_creator: 'sticker_pack',
};

export const isStaff = (r?: StaffRole | null) => !!r && STAFF_ROLES.includes(r);
export const isCreator = (r?: StaffRole | null) => !!r && CREATOR_ROLES.includes(r);
export const canManageContent = (r?: StaffRole | null) => r === 'super_admin' || r === 'content_manager';
export const canSeeFinancials = (r?: StaffRole | null) => r === 'super_admin';

// where to land each role after login
export function homeForRole(r?: StaffRole | null): string {
  if (r === 'super_admin') return '/admin';
  if (r === 'content_manager') return '/admin/approvals';
  if (isCreator(r)) return '/studio';
  return '/account';
}

export const PRODUCT_TYPE_LABEL: Record<string, string> = {
  story_book: 'Story Book', audiobook: 'Audiobook', puzzle_book: 'Puzzle Book', sticker_pack: 'Sticker Pack',
};

export const WORKFLOW_STAGES = [
  'idea', 'writing', 'illustration', 'audio_production', 'review', 'ready_for_upload', 'pending_approval', 'published',
] as const;
export type WorkflowStage = typeof WORKFLOW_STAGES[number];
