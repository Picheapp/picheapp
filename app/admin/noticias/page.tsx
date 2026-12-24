import PanelShortcuts from '@/components/PanelShortcuts';
import Link from 'next/link';
import { ActBtn, Chip, DashHero, DTabs, Notice, Sec } from '@/components/Dash';
import { db, fdate, requireAdmin } from '@/lib/auth';
import { DEFAULT_FEEDS, getPosts, TOPICS, type Post } from '@/lib/news';
import { activateV3 } from '@/app/actions/v3';
import { newsBotNow, postAction, saveFeeds, savePost } from '@/app/actions/news';
import { ADMIN_V3_TABS } from '../estadisticas/tabs';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;
export const metadata = { title: 'Noticias — Admin Pichea' };

function PostForm({ p }: { p?: Post }) {
  return (
    <form action={savePost} className="form panel">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="field">
        <label htmlFor={`t-${p?.id || 'n'}`}>Título</label>
        <input id={`t-${p?.id || 'n'}`} name="title" required maxLength={160} defaultValue={p?.title} />
      </div>
      <div className="field">
        <label htmlFor={`s-${p?.id || 'n'}`}>Resumen (sale en la lista)</label>
        <textarea id={`s-${p?.id || 'n'}`} name="summary" rows={2} maxLength={600} defaultValue={p?.summary} />
      </div>
      <div className="field">
        <label htmlFor={`b-${p?.id || 'n'}`}>Explicación o artículo</label>
        <textarea id={`b-${p?.id || 'n'}`} name="body" rows={p ? 6 : 8} maxLength={8000} defaultValue={p?.body} />
      </div>
      <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: 1, minWidth: 160 }}>
          <label>Tema</label>
          <select name="topic" defaultValue={p?.topic || ''}>
            <option value="">General</option>
            {Object.entries(TOPICS).map(([k, t]) => (
              <option key={k} value={k}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field" style={{ flex: 1, minWidth: 160 }}>
          <label>Negocio relacionado (id, opcional)</label>
          <input name="listing_id" defaultValue={p?.listing_id || ''} />
        </div>
      </div>
      <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: 2, minWidth: 200 }}>
          <label>Foto (enlace https, opcional)</label>
          <input name="image_url" defaultValue={p?.image_url || ''} placeholder="Solo fotos tuyas o con permiso" />
        </div>
        <div className="field" style={{ flex: 1, minWidth: 140 }}>
          <label>Crédito de la foto</label>
          <input name="image_credit" defaultValue={p?.image_credit || ''} />
        </div>
      </div>
      <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: 1, minWidth: 140 }}>
          <label>Fuente</label>
          <input name="source_name" defaultValue={p?.source_name || ''} placeholder="Ej: El Nuevo Día" />
        </div>
        <div className="field" style={{ flex: 2, minWidth: 200 }}>
          <label>Enlace de la fuente</label>
          <input name="source_url" defaultValue={p?.source_url || ''} placeholder="https://" />
        </div>
      </div>
      <div className="row gap-8">
        {p?.kind === 'noticia' && p.status !== 'approved' ? <Link href="/admin/social-ai">Ir al Publicador de noticias →</Link> : (
          <button className="btn-s" type="submit" name="publish" value="1">
            {p?.status === 'approved' ? 'Guardar' : 'Guardar y publicar'}
          </button>
        )}
        {p?.status !== 'approved' && (
          <button className="btn-s ghost" type="submit" name="publish" value="0">
            Guardar sin publicar
          </button>
        )}
      </div>
    </form>
  );
}

export default async function AdminNoticias({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; bot?: string; descartadas?: string; repetidas?: string; fallaron?: string; ver?: string }> }) {
  const sp = await searchParams;
  const se = await requireAdmin('/admin/noticias');
  const ver = sp.ver === 'publicadas' ? 'approved' : sp.ver === 'rechazadas' ? 'rejected' : 'pending';
  const { posts, ready } = await getPosts({ status: ver, limit: 40 });
  const c = db();
  const { data: fs } = c ? await c.from('settings').select('value').eq('key', 'news_feeds').maybeSingle() : { data: null };
  const feeds = fs?.value ? String(fs.value) : DEFAULT_FEEDS.join('\n');

  return (
    <>
      <DashHero title="Noticias y blog" subtitle="El bot busca noticias de Puerto Rico; tú apruebas lo que sale" s={se} active="/admin" back="/admin" />
      {/* Keep the sidebar immediately after the full-width hero in the desktop dashboard grid. */}
      <DTabs base="/admin" tab="noticias" tabs={ADMIN_V3_TABS} desktopOnly />
      <Sec><div className="panel"><h3>Publicador de Pichea Noticias</h3><p className="sub">Revisa las portadas y publica la misma noticia en la web y en Instagram.</p><Link className="cta" href="/admin/social-ai">Abrir publicador →</Link></div></Sec>
      {sp.ok === 'activado' && <Notice>Listo: noticias activadas.</Notice>}
      {sp.ok === '1' && <Notice>Cambios guardados.</Notice>}
      {sp.bot !== undefined && (
        <Notice kind={Number(sp.bot) ? 'ok' : 'err'}>
          El bot escribió {sp.bot} noticia(s) nueva(s) para revisar. Descartó {sp.descartadas || 0} que no eran útiles para Pichea y saltó {sp.repetidas || 0} que ya estaban.
          {sp.fallaron ? ` No pudo leer: ${sp.fallaron}.` : ''}
        </Notice>
      )}
      {sp.error && <Notice kind="err">No se pudo: {({ titulo: 'falta el título.', 'usar-publicador': 'Usa el Publicador de noticias y revisa las dos portadas antes de enviar.', 'falta-portada': 'Una noticia publicada no puede quedarse sin portada.', 'nota-no-disponible': 'No se pudo cargar la nota.' } as Record<string, string>)[sp.error] || sp.error}</Notice>}

      {!ready ? (
        <Sec last>
          <div className="panel">
            <h3>Activa las noticias</h3>
            <p className="sub">Crea las tablas nuevas de estadísticas, Pichea TV y noticias. No borra ni cambia nada de lo que ya existe.</p>
            <form action={activateV3}>
              <input type="hidden" name="back" value="/admin/noticias" />
              <button className="cta" type="submit" style={{ height: 46, fontSize: 15 }}>
                Activar
              </button>
            </form>
          </div>
        </Sec>
      ) : (
        <>
          <Sec>
            <div className="panel">
              <h3>Bot de noticias</h3>
              <p className="sub">
                Lee los medios de Puerto Rico, escribe un resumen y una explicación con palabras propias, y cita la fuente con su enlace. No copia el artículo ni usa las fotos del medio. Todo entra aquí como pendiente. Corre solo cada mañana y también cuando
                toques el botón (tarda 1 o 2 minutos).
              </p>
              <form action={newsBotNow}>
                <button className="cta grad" type="submit" style={{ height: 48, fontSize: 15 }}>
                  ✨ Buscar noticias ahora
                </button>
              </form>
            </div>
          </Sec>

          <Sec
            title={ver === 'approved' ? 'Publicadas' : ver === 'rejected' ? 'Rechazadas' : 'Por revisar'}
            right={
              <span className="row gap-8">
                <Link href="/admin/noticias">Pendientes</Link>
                <Link href="/admin/noticias?ver=publicadas">Publicadas</Link>
                <Link href="/admin/noticias?ver=rechazadas">Rechazadas</Link>
              </span>
            }
          >
            {posts.length === 0 && <p className="st-empty">No hay notas aquí.</p>}
            <div className="list">
              {posts.map((p) => (
                <div key={p.id} className="drow">
                  <div className="top">
                    <span className="t">{p.title}</span>
                    <Chip status={p.status} label={p.status === 'approved' ? 'Publicada' : undefined} />
                  </div>
                  <span className="m">
                    {p.kind === 'blog' ? 'Blog' : 'Noticia'} · {TOPICS[p.topic || '']?.label || 'General'} · {fdate(p.published_at || p.created_at, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                    {p.source_url && (
                      <>
                        {' · Fuente: '}
                        <a href={p.source_url} target="_blank" rel="noopener">
                          {p.source_name || 'enlace'}
                        </a>
                      </>
                    )}
                  </span>
                  {p.summary && <div className="info">{p.summary}</div>}
                  <div className="acts">
                    {p.status !== 'approved' && (p.kind === 'noticia' ? <Link href="/admin/social-ai">Publicar con portadas →</Link> : <ActBtn action={postAction} fields={{ id: p.id, action: 'approve' }} label="Publicar" kind="green" />)}
                    {p.status === 'approved' && (
                      <Link href={`/noticias/${p.slug}`} className="btn-s ghost">
                        Ver
                      </Link>
                    )}
                    {p.status === 'approved' && <ActBtn action={postAction} fields={{ id: p.id, action: 'unpublish' }} label="Despublicar" kind="ghost" />}
                    {p.status === 'pending' && <ActBtn action={postAction} fields={{ id: p.id, action: 'reject' }} label="Rechazar" kind="ghost" />}
                    <ActBtn action={postAction} fields={{ id: p.id, action: 'delete' }} label="Borrar" kind="ghost" />
                  </div>
                  <details>
                    <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>Editar</summary>
                    <PostForm p={p} />
                  </details>
                </div>
              ))}
            </div>
          </Sec>

          <Sec title="Escribir en el blog">
            <PostForm />
          </Sec>

          <Sec title="Fuentes del bot" last>
            <form action={saveFeeds} className="form panel">
              <div className="field">
                <label htmlFor="feeds">Enlaces RSS de medios, uno por línea</label>
                <textarea id="feeds" name="feeds" rows={8} defaultValue={feeds} style={{ fontSize: 12 }} />
              </div>
              <button className="btn-s" type="submit">
                Guardar fuentes
              </button>
            </form>
          </Sec>
        </>
      )}
      <PanelShortcuts base="/admin" tab="noticias" tabs={ADMIN_V3_TABS} />
    </>
  );
}
