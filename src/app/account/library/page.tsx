import { createClient } from '@/lib/supabase/server';
export default async function Library() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: ents } = await supabase.from('entitlements')
    .select('kind, products(id,title,type,slug)').eq('user_id', user!.id);
  return (
    <div className="card">
      <h2>Your library</h2>
      {!ents?.length && <p className="muted">No purchases yet. Visit the <a href="/shop">shop</a>.</p>}
      <div className="product-grid">
        {(ents ?? []).map((e, idx) => {
          const p = e.products as unknown as { id: string; title: string; type: string; slug: string };
          return (
            <div key={idx} className="pcard"><div className={`cover c-${p.type}`}>📖</div>
              <div className="pbody"><h3>{p.title}</h3>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <a className="btn btn-soft" href={`/read/${p.id}`}>Read/Play</a>
                  {e.kind === 'download' && <a className="btn btn-primary" href={`/api/download/${p.id}`}>Download</a>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
