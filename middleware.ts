import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

// v3 (legacy /admin) role gate — unchanged, still governs /admin/*
const ADMIN_OK = ['super_admin', 'content_manager'];
const SUPER_ONLY = ['super_admin'];

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return req.cookies.getAll(); },
        setAll(toSet: { name: string; value: string; options?: object }[]) {
          toSet.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          toSet.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  const path = req.nextUrl.pathname;
  const needsAuth = ['/account', '/read', '/admin', '/studio'].some(p => path.startsWith(p));
  if (needsAuth && !user) {
    const url = req.nextUrl.clone(); url.pathname = '/login'; url.searchParams.set('next', path);
    return NextResponse.redirect(url);
  }

  if (path.startsWith('/studio') && user) {
    // FIX (found during launch-prep security review): this used to check the
    // v3 `profiles.staff_role` column, which v4 team members (assigned via
    // role_id / roles / role_permissions) never have set. That silently
    // locked every Studio team member out at the network edge, even though
    // the page-level check in src/lib/permissions.ts would have let them in.
    // The Studio's own layout (src/app/studio/layout.tsx) already re-checks
    // has_perm('view_dashboard') server-side and renders a clear "no access"
    // message — so this gate only needs to stop fully unassigned users early.
    const { data: profile } = await supabase.from('profiles').select('role_id, suspended').eq('id', user.id).single();
    if (!profile?.role_id || profile.suspended) {
      const u = req.nextUrl.clone(); u.pathname = '/account'; return NextResponse.redirect(u);
    }
  }

  if (path.startsWith('/admin') && user) {
    const { data: profile } = await supabase.from('profiles').select('staff_role').eq('id', user.id).single();
    const role = profile?.staff_role as string | null;
    const deny = () => { const u = req.nextUrl.clone(); u.pathname = '/account'; return NextResponse.redirect(u); };
    // financial sub-routes are super_admin only
    const superRoutes = ['/admin/revenue', '/admin/orders', '/admin/subscriptions', '/admin/customers', '/admin/payouts'];
    if (superRoutes.some(r => path.startsWith(r))) { if (!SUPER_ONLY.includes(role ?? '')) return deny(); }
    else if (!ADMIN_OK.includes(role ?? '')) return deny();
  }
  return res;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'] };
