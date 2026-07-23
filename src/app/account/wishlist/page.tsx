import { createClient } from '@/lib/supabase/server';
export default async function Wishlist() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data } = await supabase.from('wishlist').select('products(id,title,type,slug)').eq('user_id', user!.id);
  return (<div className="card"><h2>Wishlist</h2><div className="product-grid">
    {(data ?? []).map((w, i) => { const p = w.products as unknown as { title: string; type: string; slug: string }; return (
      <a key={i} className="pcard" href={`/shop/${p.slug}`}><div className={`cover c-${p.type}`}>📖</div><div className="pbody"><h3>{p.title}</h3></div></a>); })}
  </div>{!data?.length && <p className="muted">Your wishlist is empty.</p>}</div>);
}
