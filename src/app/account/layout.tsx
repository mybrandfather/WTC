import { signOut } from '@/app/auth/actions';
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="wrap page">
      <h1>My Account</h1>
      <div className="dash">
        <nav className="dash-nav card">
          <a href="/account">Overview</a>
          <a href="/account/library">Library</a>
          <a href="/account/children">Child profiles</a>
          <a href="/account/subscription">Subscription</a>
          <a href="/account/orders">Orders</a>
          <a href="/account/wishlist">Wishlist</a>
          <form action={signOut}><button className="dash-nav" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '11px 14px', fontWeight: 700, color: 'var(--ink-soft)' }}>Log out</button></form>
        </nav>
        <div>{children}</div>
      </div>
    </main>
  );
}
