import CardCRM from '@/components/CardCRM';
import { digitalAccess } from '@/lib/digital-access';
import { myListings } from '@/lib/panel';
import { kinds } from '@/lib/digital-card';
import { saveBrand } from '@/app/actions/digital-card';
import { hasWallet } from '@/lib/digital-wallet';
import { formatContact } from '@/lib/connect-card';
import { ShareMenu } from '@/components/DigitalShare';
import css from '@/components/digital.module.css';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, requireSession } from '@/lib/auth';
import { connectEnabled, safeLinks, validCardId, type CardDraft } from '@/lib/connect-server';
import { makeShareLinks } from '@/lib/connect-card';
import { saveConnectCard, setConnectVisibility } from '@/app/actions/connect';
import { Sec } from '@/components/Dash';
import PanelShell from '../PanelShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Digital Card · Pichea' };
type Card = CardDraft & {
  id: string;
  listing_id: string;
  is_public: boolean;
  card_kind: keyof typeof kinds;
  member_email: string | null;
};
const linkStr = (links: unknown) =>
  safeLinks(links)
    .map((x) => x.label + '|' + x.href)
    .join('\n');
const editorFields = [
  ['name', 'Nombre', 'text', 100],
  ['slug', 'Enlace personal', 'text', 60],
  ['job_title', 'Puesto', 'text', 100],
  ['department', 'Departamento', 'text', 100],
  ['work_email', 'Correo de trabajo', 'email', 254],
  ['work_phone', 'Teléfono de trabajo', 'tel', 40],
  ['work_whatsapp', 'WhatsApp', 'tel', 40],
  ['photo_url', 'URL HTTPS de la foto', 'url', 1024],
] as const;

export default async function ConnectPanel({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; edit?: string; ok?: string; error?: string }>;
}) {
  if (!connectEnabled()) notFound();
  const sp = await searchParams,
    s = await requireSession('/panel/connect'),
    c = db();
  const owned = await myListings(s);
  const list = owned.find((x) => x.id === sp.listing) ?? owned[0];
  const access = list ? await digitalAccess(s, list.id) : null;
  const account = access?.a;
  const manage = !!access?.owner;
  const roster =
    manage && c
      ? await c.from('listing_team').select('email').eq('listing_id', list.id).order('email')
      : null;
  const business =
    access && c ? await c.from('listings').select('status,phone').eq('id', list.id).maybeSingle() : null;
  const query = access?.c
    .from('connect_cards')
    .select(
      'id,listing_id,slug,name,job_title,department,work_email,work_phone,work_whatsapp,photo_url,quick_links,is_public,card_kind,member_email',
    )
    .eq('listing_id', list.id);
  const cardsRes =
    query && access
      ? await (manage ? query : query.eq('member_email', access.email).eq('is_public', true))
          .order('created_at', { ascending: true })
          .limit(1000)
      : null;
  const cards = (cardsRes?.data ?? []) as Card[];
  const edit = sp.edit && validCardId(sp.edit) ? cards.find((x) => x.id === sp.edit) : undefined;
  const route = '/panel/connect?listing=' + encodeURIComponent(list?.id ?? '');
  return (
    <PanelShell
      se={s}
      tab="connect"
      subtitle="Digital Card · Tus tarjetas y contactos"
      empty={!owned.length}
      ok={typeof sp.ok === 'string' ? sp.ok.slice(0, 180) : null}
      error={typeof sp.error === 'string' ? sp.error.slice(0, 180) : null}
    >
      <Sec title="Negocio o proveedor de servicios">
        <form method="get" action="/panel/connect" className="form panel">
          <label className="field">
            Negocio
            <select name="listing" defaultValue={list?.id}>
              {owned.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="cta">
            Ver tarjetas
          </button>
        </form>
      </Sec>
      {list && process.env.PICHEA_AGENDA === '1' && <Sec title="Booking Pro">
        <Link className="cta" href={'/panel/agenda/'+encodeURIComponent(list.id)}>Agenda, servicios y caja</Link>
      </Sec>}
      {account && list && process.env.PICHEA_COMMERCE_ENABLED === '1' && (
        <Sec title="Website y comercio">
          <Link className="cta" href={'/panel/connect/comercio?listing='+encodeURIComponent(list.id)}>Administrar website, locales y órdenes →</Link>
        </Sec>
      )}
      {!account || !list ? (
        <Sec title="Digital Card" last>
          <p>
            Este negocio no tiene tarjetas disponibles. El dueño puede solicitar acceso sin cambiar su plan
            básico.
          </p>
          <Link className="cta" href="/planes#connect">
            Ver planes de Digital Card
          </Link>
        </Sec>
      ) : (
        <>
          {manage && (
            <>
              <Sec key={list.id} title="Identidad del equipo">
                <details className={css.box}>
                  <summary>Personalizar todas las tarjetas de {list.name}</summary>
                  <form action={saveBrand}>
                    <input type="hidden" name="listing_id" value={list.id} />
                    <label>
                      Color de marca
                      <input type="color" name="color" defaultValue={account.brand_color} />
                    </label>
                    <label>
                      Logo HTTPS · en blanco se usa la foto del negocio
                      <input name="logo" type="url" maxLength={1024} defaultValue={account.logo_url || ''} />
                    </label>
                    <button className={css.primary}>Aplicar al equipo</button>
                  </form>
                </details>
              </Sec>
              <Sec title={edit ? 'Editar tarjeta' : 'Crear tarjeta'}>
                <form action={saveConnectCard} className="form panel" key={edit?.id || list.id}>
                  <input type="hidden" name="listing_id" value={list.id} />
                  {edit && <input type="hidden" name="id" value={edit.id} />}
                  <label className="field">
                    Tipo de tarjeta
                    <select name="card_kind" defaultValue={edit?.card_kind || 'business'}>
                      {Object.entries(kinds).map(([k, v]) => (
                        <option value={k} key={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    Asignar a una persona del equipo
                    <select name="member_email" defaultValue={edit?.member_email || ''}>
                      <option value="">Negocio o proveedor independiente</option>
                      {roster?.data?.map((x) => (
                        <option key={x.email} value={x.email}>
                          {x.email}
                        </option>
                      ))}
                    </select>
                  </label>
                  <small>
                    Para gerentes y empleados, selecciona una persona. El correo del equipo es privado.{' '}
                    <Link href="/panel/equipo">Administrar equipo</Link>
                  </small>
                  {editorFields.map(([field, label, type, limit]) => (
                    <label className="field" key={field}>
                      {label}
                      <input
                        name={field}
                        type={type}
                        maxLength={limit}
                        defaultValue={
                          edit?.[field] ??
                          (!edit
                            ? field === 'name'
                              ? list.name
                              : field === 'work_phone'
                                ? business?.data?.phone || ''
                                : ''
                            : '')
                        }
                        required={field === 'name' || field === 'slug'}
                        pattern={field === 'slug' ? '[a-z0-9]+(-[a-z0-9]+)*' : undefined}
                      />
                    </label>
                  ))}
                  <label className="field">
                    Enlaces, uno por línea, en el formato Nombre|https://sitio.com
                    <textarea
                      name="links"
                      rows={5}
                      maxLength={8192}
                      defaultValue={linkStr(edit?.quick_links)}
                    />
                  </label>
                  <p className="sub">
                    Usa solo contactos laborales autorizados. Guardar cambios en una tarjeta publicada la
                    devuelve a borrador hasta que la publiques otra vez.
                  </p>
                  <button className="cta" type="submit">
                    Guardar borrador
                  </button>
                  {edit && <Link href={route}>Cancelar edición</Link>}
                </form>
              </Sec>
            </>
          )}
          <Sec
            title={
              manage
                ? 'Tarjetas activas: ' +
                  cards.filter((x) => x.is_public).length +
                  ' / ' +
                  account.max_active_cards
                : 'Mis tarjetas'
            }
          >
            {cardsRes?.error && <p>No se pudieron cargar las tarjetas.</p>}
            {cards.length === 0 && <p>Todavía no tienes tarjetas.</p>}
            {cards.map((card) => {
              const links = makeShareLinks(card.id, account.public_slug, card.slug);
              const live = card.is_public && business?.data?.status === 'approved';
              return (
                <article key={card.id} className="panel form">
                  <div>
                    <strong>{card.name}</strong> · {kinds[card.card_kind]}
                    <p className="sub">
                      {live ? 'Publicada' : card.is_public ? 'Oculta: listing sin aprobación' : 'Borrador'}
                    </p>
                  </div>
                  {manage && (
                    <Link href={route + '&edit=' + encodeURIComponent(card.id)}>
                      Editar tarjeta y enlaces
                    </Link>
                  )}
                  {live && (
                    <>
                      <a href={'/connect/' + account.public_slug + '/' + card.slug}>Ver la tarjeta</a>
                      <ShareMenu
                        name={card.name}
                        url={links.qr}
                        nfc={links.nfc}
                        wallet={hasWallet()}
                        path={'/connect/c/' + card.id}
                        vcf={formatContact({
                          name: card.name,
                          company: list.name,
                          role: card.job_title || undefined,
                          department: card.department || undefined,
                          telephone: card.work_phone || undefined,
                          email: card.work_email || undefined,
                          website: links.profile,
                        })}
                      />
                    </>
                  )}
                  {manage && (
                    <form action={setConnectVisibility}>
                      <input type="hidden" name="listing_id" value={list.id} />
                      <input type="hidden" name="id" value={card.id} />
                      <input type="hidden" name="visibility" value={card.is_public ? 'private' : 'public'} />
                      <button className="cta" type="submit">
                        {card.is_public ? 'Desactivar' : 'Publicar'}
                      </button>
                    </form>
                  )}
                </article>
              );
            })}
          </Sec>
          {manage && (
            <Sec title="Seguimiento" last>
              <CardCRM s={s} id={list.id} />
              <Link href={'/panel/clientes?negocio=' + encodeURIComponent(list.id)}>
                Abrir CRM de clientes
              </Link>
            </Sec>
          )}
        </>
      )}
    </PanelShell>
  );
}
