import type { Session } from '@/lib/auth';
import { digitalAccess } from '@/lib/digital-access';
import DigitalContacts from './DigitalContacts';
import type { Lead } from '@/lib/digital-card';
export default async function CardCRM({ s, id }: { s: Session; id: string }) {
  const access = await digitalAccess(s, id);
  if (!access?.owner) return null;
  const { data, error } = await access.c
    .from('digital_contacts')
    .select('id,name,email,phone,company,job,created_at,source,card_id,stage,follow_up,notes')
    .eq('listing_id', id)
    .eq('owner_id', s.user.id)
    .order('created_at', { ascending: false })
    .limit(1000);
  return error ? (
    <p>Contactos de Digital Card no disponibles.</p>
  ) : (
    <DigitalContacts key={id} id={id} rows={(data || []) as Lead[]} />
  );
}
