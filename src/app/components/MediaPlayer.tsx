'use client';
import { useEffect, useState } from 'react';
// Shared audio/video player. Pulls a short-lived signed URL from /api/stream and
// never exposes the downloadable master file.
export default function MediaPlayer({ productId, kind }: { productId: string; kind: 'audio' | 'video' }) {
  const [url, setUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/api/stream/${productId}`).then(r => r.json())
      .then(d => d.url ? setUrl(d.url) : setErr(d.reason || 'Access denied'))
      .catch(() => setErr('Could not load'));
  }, [productId]);
  if (err) return <div className="reader-gate">🔒 {err}</div>;
  if (!url) return <div className="reader-gate">Loading…</div>;
  return kind === 'video'
    ? <video className="player" src={url} controls controlsList="nodownload" playsInline />
    : <audio className="player" src={url} controls controlsList="nodownload" />;
}
