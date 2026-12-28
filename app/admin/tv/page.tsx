import SmartList from '@/components/panel/SmartList';
import Fold from '@/components/panel/Fold';
import ZohoFrame from '@/components/panel/ZohoFrame';
import PanelShortcuts from '@/components/PanelShortcuts';
import Link from 'next/link';
import { ActBtn, DashHero, DTabs, Notice, Sec } from '@/components/Dash';
import { requireAdmin } from '@/lib/auth';
import { getTvVideos, ytThumb } from '@/lib/tv';
import { activateV3, addTvVideo, tvAction } from '@/app/actions/v3';
import { ADMIN_V3_TABS } from '../estadisticas/tabs';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pichea TV — Admin Pichea' };

const ERR: Record<string, string> = {
  enlace: 'Ese enlace no es de un video de YouTube.',
  negocio: 'No encontré ese negocio. Pega el enlace de su perfil en Pichea o escribe el nombre exacto.',
};

export default async function AdminTv({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const se = await requireAdmin('/admin/tv');
  const { videos, fromDb } = await getTvVideos();

  return (
    <>
      <DashHero title="Administración" subtitle="Entrevistas en el inicio y en el perfil de cada negocio" s={se} active="/admin" back="/admin" />
      <DTabs base="/admin" tab="tv" tabs={ADMIN_V3_TABS} desktopOnly />
      <ZohoFrame base="/admin" tab="tv" tabs={ADMIN_V3_TABS} subtitle="Entrevistas en el inicio y en el perfil de cada negocio">
      {sp.ok === 'activado' ? <Notice>Listo: Pichea TV activado con tus 3 episodios.</Notice> : sp.ok ? <Notice>Cambios guardados.</Notice> : null}
      {sp.error && <Notice kind="err">{ERR[sp.error] || sp.error}</Notice>}

      {!fromDb ? (
        <Sec>
          <div className="panel">
            <h3>Activa Pichea TV para añadir y cambiar videos</h3>
            <p className="sub">Por ahora el inicio enseña tus 3 episodios. Al activar se crean las tablas nuevas (no borra nada) y esos 3 videos quedan guardados para que los puedas cambiar.</p>
            <form action={activateV3}>
              <input type="hidden" name="back" value="/admin/tv" />
              <button className="cta" type="submit" style={{ height: 46, fontSize: 15 }}>
                Activar
              </button>
            </form>
          </div>
        </Sec>
      ) : (
        <Fold label="Añadir video" hint="Enlace de YouTube, programa y negocio" open={!videos.length || Boolean(sp.error)}>
          <form action={addTvVideo} className="form panel">
            <div className="field">
              <label htmlFor="url">Enlace de YouTube</label>
              <input id="url" name="url" required placeholder="https://youtu.be/..." />
            </div>
            <div className="field">
              <label htmlFor="title">Título (si lo dejas vacío, uso el de YouTube)</label>
              <input id="title" name="title" maxLength={160} />
            </div>
            <div className="field">
              <label htmlFor="show">Programa</label>
              <input id="show" name="show" list="shows" maxLength={80} placeholder="Ej: CEO Podcast" />
              <datalist id="shows">
                {[...new Set(videos.map((v) => v.show).filter(Boolean))].map((x) => (
                  <option key={x!} value={x!} />
                ))}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="listing">Negocio entrevistado (opcional)</label>
              <input id="listing" name="listing" placeholder="Nombre del negocio o enlace de su perfil en Pichea" />
            </div>
            <label className="row gap-8" style={{ fontWeight: 700, fontSize: 14 }}>
              <input type="checkbox" name="featured" defaultChecked /> Mostrar en el slider del inicio
            </label>
            <button className="cta grad" type="submit" style={{ height: 48, fontSize: 15 }}>
              Añadir a Pichea TV
            </button>
          </form>
        </Fold>
      )}

      <Sec title={`Videos (${videos.length})`} right={<Link href="/tv">Ver Pichea TV</Link>} last>
        <SmartList>
          {videos.map((v) => (
            <div key={v.id} className="drow">
              <div className="row gap-12" style={{ alignItems: 'flex-start' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ytThumb(v.youtube_id)} alt="" width={120} height={68} style={{ borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div className="t">{v.title}</div>
                  <span className="ops-pill">{v.featured ? 'En el inicio' : 'Solo en Pichea TV'}</span>
                  <div className="m">
                    {v.show ? `${v.show} · ` : ''}
                    {v.listing ? (
                      <>
                        <Link href={`/negocio/${v.listing.id}`}>{v.listing.name}</Link>
                      </>
                    ) : (
                      'Sin negocio'
                    )}
                  </div>
                </div>
              </div>
              {fromDb && (
                <>
<details className="zp-more"><summary>Editar negocio y programa</summary>
                  <form action={tvAction} className="inline-form">
                    <input type="hidden" name="id" value={v.id} />
                    <input type="hidden" name="action" value="listing" />
                    <input name="listing" defaultValue={v.listing?.name || ''} placeholder="Negocio (nombre o enlace)" aria-label="Negocio" />
                    <button className="btn-s" type="submit">
                      Guardar
                    </button>
                  </form>
                  <form action={tvAction} className="inline-form">
                    <input type="hidden" name="id" value={v.id} />
                    <input type="hidden" name="action" value="show" />
                    <input name="show" list="shows" defaultValue={v.show || ''} placeholder="Programa" aria-label="Programa" />
                    <button className="btn-s" type="submit">
                      Guardar
                    </button>
                  </form>
</details>
                  <div className="acts">
                    <ActBtn action={tvAction} fields={{ id: v.id, action: 'up' }} label="↑ Subir" kind="ghost" />
                    <ActBtn action={tvAction} fields={{ id: v.id, action: 'down' }} label="↓ Bajar" kind="ghost" />
                    <ActBtn action={tvAction} fields={{ id: v.id, action: 'toggle' }} label={v.featured ? 'Quitar del inicio' : 'Poner en el inicio'} kind="ghost" />
                    <ActBtn action={tvAction} fields={{ id: v.id, action: 'delete' }} label="Borrar" kind="ghost" />
                  </div>
                </>
              )}
            </div>
          ))}
        </SmartList>
      </Sec>
      </ZohoFrame>
      <PanelShortcuts base="/admin" tab="tv" tabs={ADMIN_V3_TABS} />
    </>
  );
}
