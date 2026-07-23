import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://www.wondertalesclub.com'),
  title: { default: 'WonderTales Club — Magical Stories for Growing Minds', template: '%s · WonderTales Club' },
  description: "Premium children's storybooks, audiobooks, and reading adventures. Reviewed by our creative team before your child ever sees them.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <header className="site-header">
          <a className="logo" href="/">✨ WonderTales Club</a>
          <nav className="main-nav">
            <a href="/shop">Stories</a>
            <a href="/shop?type=audiobook">Audiobooks</a>
            <a href="/plans">Membership</a>
            <a href="/about">About</a>
            <a href="/contact">Contact</a>
            <a href="/account">Account</a>
          </nav>
        </header>
        {children}
        <footer className="site-footer">
          <div className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              <a href="/about">About</a>
              <a href="/contact">Contact</a>
              <a href="/faq">FAQ</a>
              <a href="/privacy">Privacy Policy</a>
              <a href="/terms">Terms of Service</a>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,.12)' }}>
              <span>© 2026 WonderTales Club</span>
              {/* Creator Studio login — footer ONLY, per Creative Bible v1.0. Never in main nav. */}
              <a href="/studio-login" style={{ opacity: 0.7 }}>Creator Studio</a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
