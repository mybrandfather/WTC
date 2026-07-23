'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
export default function AddToCart({ productId }: { productId: string }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function add(buyNow: boolean) {
    setBusy(true);
    const r = await fetch('/api/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId, action: 'add' }) });
    setBusy(false);
    if (r.status === 401) return router.push('/login?next=/shop');
    if (buyNow) router.push('/account/cart' as never);
    else router.refresh();
  }
  return (
    <div className="modal-actions">
      <button className="btn btn-primary" disabled={busy} onClick={() => add(true)}>⚡ Buy now</button>
      <button className="btn btn-ghost" disabled={busy} onClick={() => add(false)}>🛒 Add to cart</button>
    </div>
  );
}
