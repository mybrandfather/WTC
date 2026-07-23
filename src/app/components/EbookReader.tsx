'use client';
import { useEffect, useState } from 'react';
// Renders paginated ebook content fetched from the entitlement-gated stream URL.
export default function EbookReader({ productId }: { productId: string }) {
  const [pages, setPages] = useState<string[]>([]);
  const [i, setI] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/api/stream/${productId}`).then(r => r.json()).then(async d => {
      if (!d.url) return setErr(d.reason || 'Access denied');
      const text = await fetch(d.url).then(r => r.text());
      setPages(text.split(/\n\n+/).filter(Boolean));
    }).catch(() => setErr('Could not load'));
  }, [productId]);
  if (err) return <div className="reader-gate">🔒 {err}</div>;
  if (!pages.length) return <div className="reader-gate">Opening your book…</div>;
  return (
    <div className="reader">
      <div className="reader-page">{pages[i]}</div>
      <div className="reader-nav">
        <button className="btn btn-soft" disabled={i === 0} onClick={() => setI(i - 1)}>← Back</button>
        <span>{i + 1} / {pages.length}</span>
        <button className="btn btn-soft" disabled={i === pages.length - 1} onClick={() => setI(i + 1)}>Next →</button>
      </div>
    </div>
  );
}
