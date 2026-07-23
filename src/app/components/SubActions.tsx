'use client';
async function start(planCode: string) {
  const r = await fetch('/api/subscriptions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planCode }) });
  const d = await r.json(); if (d.url) location.href = d.url;
}
async function portal() { const r = await fetch('/api/portal', { method: 'POST' }); const d = await r.json(); if (d.url) location.href = d.url; }
export default function SubActions({ hasSub }: { hasSub: boolean }) {
  return hasSub
    ? <button className="btn btn-soft" onClick={portal}>Manage / cancel</button>
    : <div style={{ display: 'flex', gap: 10 }}><button className="btn btn-ghost" onClick={() => start('story_explorer')}>Story Explorer $9.99</button><button className="btn btn-primary" onClick={() => start('family')}>Family $17.99</button></div>;
}
