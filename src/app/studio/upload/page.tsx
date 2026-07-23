import { getSessionRole } from '@/lib/role';
import { ROLE_PRODUCT_TYPE, PRODUCT_TYPE_LABEL } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/server';
import UploadForm from '@/app/components/UploadForm';
export default async function Upload() {
  const { role } = await getSessionRole();
  const type = role ? ROLE_PRODUCT_TYPE[role] : undefined;
  const supabase = await createClient();
  const { data: characters } = await supabase.from('characters').select('id,name');
  const { data: series } = await supabase.from('series').select('id,title');
  return (
    <div className="card">
      <h2>Upload Center {type && <span className="muted">· {PRODUCT_TYPE_LABEL[type]}</span>}</h2>
      <UploadForm type={type} characters={characters ?? []} series={series ?? []} />
    </div>
  );
}
