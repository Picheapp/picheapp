import SmartList from '@/components/panel/SmartList';
import Fold from '@/components/panel/Fold';
import { NextStep } from '@/components/NextStep';
import Link from 'next/link';
import { ActBtn, Chip, Empty, Kpis, Sec } from '@/components/Dash';
import { db, fdate, money, requireSession } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import { prDate } from '@/lib/community-rules';
import { siteUrl } from '@/lib/stripe';
import { invoiceStatus, saveInvoice } from '@/app/actions/pro';
import PanelShell, { ListingSelect } from '../PanelShell';
import InvoiceEditor from './InvoiceEditor';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Facturas — Pichea' };

type I = { id: string; code: string; number: number; listing_id: string; client_name: string; client_email: string | null; client_phone: string | null; total: number; status: string; due: string | null; created_at: string };
const LABEL: Record<string, string> = { draft: 'Borrador', sent: 'Enviada', paid: 'Pagada', void: 'Anulada' };

export default async function Facturas({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/facturas');
  const listings = await myListings(se);
  const c = db();
  let inv: I[] = [];
  let services: { name: string; price: number | null }[] = [];
  if (c && listings.length) {
    const ids = listings.map((l) => l.id);
    const [a, b] = await Promise.all([
      c.from('invoices').select('id,code,number,listing_id,client_name,client_email,client_phone,total,status,due,created_at').in('listing_id', ids).order('created_at', { ascending: false }).limit(200),
      c.from('listings').select('services').in('id', ids),
    ]);
    inv = (a.data as I[]) || [];
    services = ((b.data as { services: { name: string; price: number | null }[] }[]) || []).flatMap((x) => x.services || []).slice(0, 30);
  }
  const owed = inv.filter((i) => i.status === 'sent').reduce((n, i) => n + Number(i.total), 0);
  const paid = inv.filter((i) => i.status === 'paid').reduce((n, i) => n + Number(i.total), 0);
  const name = (id: string) => listings.find((l) => l.id === id)?.name || '';
  const today = prDate();
  const late = (i: I) => i.status === 'sent' && Boolean(i.due) && i.due!.slice(0, 10) < today;
  const overdue = inv.filter(late);
  const base = siteUrl();
  return (
    <PanelShell se={se} tab="facturas" subtitle="Crea y envía facturas a tus clientes" ok={sp.ok ? 'Factura creada. Envíala por WhatsApp o email desde la lista.' : null} error={sp.error ? 'Escribe el cliente y al menos una línea.' : null} empty={!listings.length}>
      <Sec>
        <Kpis
          items={[
            { label: 'Por cobrar', value: money(owed), hint: `${inv.filter((i) => i.status === 'sent').length} enviadas` },
            { label: 'Vencido', value: money(overdue.reduce((n, i) => n + Number(i.total), 0)), hint: `${overdue.length} por dar seguimiento`, color: overdue.length ? '#F52235' : undefined },
            { label: 'Cobrado', value: money(paid), color: '#1E6B3E' },
            { label: 'Borradores', value: inv.filter((i) => i.status === 'draft').length },
          ]}
        />
      </Sec>
      <Fold label="Nueva factura" hint="Escoge el cliente, añade las líneas y envíala" open={!inv.length || Boolean(sp.error)}><NextStep title="Antes de enviarla" hint="Confirma el cliente, el concepto y el total. Al crearla podrás compartirla por WhatsApp o email." steps={['Ejemplo de concepto — Limpieza de oficina, dos horas.','Comprueba el monto y crea la factura.','Abre Tus facturas para enviarla al cliente y revisar el estado.']} />
        <form action={saveInvoice} className="form panel">
          <ListingSelect listings={listings} />
          <div className="field">
            <label htmlFor="client_name">Cliente</label>
            <input id="client_name" name="client_name" required maxLength={120} placeholder="Nombre o empresa" />
          </div>
          <div className="row gap-8">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="client_email">Email</label>
              <input id="client_email" name="client_email" type="email" maxLength={120} />
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="client_phone">Teléfono</label>
              <input id="client_phone" name="client_phone" maxLength={30} />
            </div>
          </div>
          <InvoiceEditor services={services} />
          <div className="row gap-8">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="due">Vence</label>
              <input id="due" name="due" type="date" />
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="status">Guardar como</label>
              <select id="status" name="status" defaultValue="sent">
                <option value="sent">Lista para enviar</option>
                <option value="draft">Borrador</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="notes">Notas / forma de pago</label>
            <textarea id="notes" name="notes" rows={2} maxLength={1000} placeholder="ATH Móvil: 787-000-0000 · Gracias por su negocio" />
          </div>
          <button className="cta" type="submit">
            Crear factura
          </button>
        </form>
      </Fold>
      <Sec title="Tus facturas" last>
        {inv.length === 0 ? (
          <Empty>Todavía no has creado facturas.</Empty>
        ) : (
          <SmartList className="dlist" placeholder="Buscar por cliente o número">
            {[...overdue, ...inv.filter((i) => !late(i))].map((i) => {
              const link = `${base}/factura/${i.code}`;
              const days = late(i) ? Math.round((Date.parse(today) - Date.parse(i.due!.slice(0, 10))) / 864e5) : 0;
              const msg = encodeURIComponent(late(i) ? `Hola ${i.client_name}, le escribimos de ${name(i.listing_id)}. Le recordamos que su factura #${i.number} por ${money(i.total)} venció el ${fdate(i.due!, { day: 'numeric', month: 'long' })}. La puede ver aquí: ${link}. Si ya la pagó, déjenos saber. ¡Gracias!` : `Hola ${i.client_name}, aquí está su factura #${i.number} de ${name(i.listing_id)} por ${money(i.total)}: ${link}`);
              const phone = (i.client_phone || '').replace(/\D/g, '');
              return (
                <div key={i.id} className="drow">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Link href={`/factura/${i.code}`}>
                      <b>
                        #{i.number} · {i.client_name}
                      </b>
                    </Link>{' '}
                    <Chip status={late(i) ? 'failed' : i.status === 'sent' ? 'pending' : i.status === 'paid' ? 'confirmed' : 'cancelled'} label={late(i) ? 'Vencida' : LABEL[i.status]} />
                    <div className="sub">
                      {money(i.total)} · {fdate(i.created_at)}
                      {late(i) ? ` · venció hace ${days} ${days === 1 ? 'día' : 'días'}` : i.due ? ` · vence ${fdate(i.due)}` : ''} · {name(i.listing_id)}
                    </div>
                  </div>
                  <a className={late(i) ? 'btn-s zp-remind' : 'btn-s ghost'} href={`https://wa.me/${phone ? (phone.length === 10 ? `1${phone}` : phone) : ''}?text=${msg}`} target="_blank" rel="noopener">
                    {late(i) ? 'Recordar por WhatsApp' : 'WhatsApp'}
                  </a>
                  {i.client_email && (
                    <a className="btn-s ghost" href={`mailto:${i.client_email}?subject=${encodeURIComponent(late(i) ? `Recordatorio: factura #${i.number}` : `Factura #${i.number}`)}&body=${msg}`}>
                      Email
                    </a>
                  )}
                  {i.status !== 'paid' && i.status !== 'void' && <ActBtn action={invoiceStatus} fields={{ id: i.id, status: 'paid' }} label="Marcar pagada" kind="green" />}
                  {i.status !== 'void' && i.status !== 'paid' && <ActBtn action={invoiceStatus} fields={{ id: i.id, status: 'void' }} label="Anular" kind="danger" />}
                </div>
              );
            })}
          </SmartList>
        )}
      </Sec>
    </PanelShell>
  );
}
