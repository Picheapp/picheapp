import SmartList from '@/components/panel/SmartList';
import ZohoFrame from '@/components/panel/ZohoFrame';
import PanelShortcuts from '@/components/PanelShortcuts';
import { DashHero, DTabs, Notice, Sec } from '@/components/Dash';
import PushToggle from '@/components/PushToggle';
import { db, fdate, requireAdmin } from '@/lib/auth';
import { pushConfig } from '@/lib/push';
import { sendBroadcast } from '@/app/actions/push';
import { ADMIN_V3_TABS } from '../estadisticas/tabs';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;
export const metadata = { title: 'Notificaciones push — Admin Pichea' };

type B = { id: string; title: string; body: string; audience: string; sent: number; failed: number; created_at: string };

export default async function PushAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const s = await requireAdmin('/admin/push');
  const sp = await searchParams;
  const cfg = pushConfig();
  const c = db();
  const count = async (k?: string) => {
    if (!c) return 0;
    let q = c.from('push_subscriptions').select('id', { count: 'exact', head: true });
    if (k) q = q.eq('platform', k);
    const { count: n } = await q;
    return n || 0;
  };
  const [total, web, android, ios] = await Promise.all([count(), count('web'), count('android'), count('ios')]);
  const { data } = c ? await c.from('push_broadcasts').select('*').order('created_at', { ascending: false }).limit(20) : { data: null };
  const hist = (data as B[] | null) || [];

  return (
    <>
      <DashHero title="Administración" subtitle="Avisos que llegan al teléfono aunque Pichea esté cerrada" s={s} active="/admin" back="/admin" />
      <DTabs base="/admin" tab="push" tabs={ADMIN_V3_TABS} desktopOnly />
      <ZohoFrame base="/admin" tab="push" tabs={ADMIN_V3_TABS} subtitle="Avisos que llegan al teléfono aunque Pichea esté cerrada">
      {sp.ok !== undefined && <Notice>Enviada a {sp.ok} aparatos.</Notice>}
      {sp.error && <Notice kind="err">Escribe el título y el mensaje.</Notice>}

      <Sec title="Estado">
        <div className="kpis">
          <div className="kpi"><b>{total}</b><span>Aparatos activados</span></div>
          <div className="kpi"><b>{web}</b><span>Web / pantalla de inicio</span></div>
          <div className="kpi"><b>{android}</b><span>App Android</span></div>
          <div className="kpi"><b>{ios}</b><span>App iPhone</span></div>
        </div>
        <div className="list" style={{ marginTop: 12 }}>
          <div className="drow"><span className="t">Web (Chrome, Android, iPhone instalada)</span><span className="m">{cfg.web ? 'Lista' : 'Faltan las llaves VAPID en Vercel'}</span></div>
          <div className="drow"><span className="t">App de Android (Firebase)</span><span className="m">{cfg.android ? 'Lista' : 'Falta FIREBASE_SERVICE_ACCOUNT'}</span></div>
          <div className="drow"><span className="t">App de iPhone (Apple)</span><span className="m">{cfg.ios ? 'Lista' : 'Falta la llave APNs de Apple'}</span></div>
        </div>
      </Sec>

      <Sec title="Tus aparatos">
        <PushToggle />
      </Sec>

      <Sec title="Enviar a todos">
        <form action={sendBroadcast} className="form panel">
          <div className="field">
            <label htmlFor="title">Título (máx. 60)</label>
            <input id="title" name="title" maxLength={60} required placeholder="Este fin de semana en Pichea" />
          </div>
          <div className="field">
            <label htmlFor="body">Mensaje (máx. 180)</label>
            <textarea id="body" name="body" maxLength={180} rows={3} required placeholder="Conciertos, playas y ofertas cerca de ti. ¡Míralos aquí!" />
          </div>
          <div className="field">
            <label htmlFor="href">Al tocarla abre (opcional)</label>
            <input id="href" name="href" placeholder="/fin-de-semana" />
          </div>
          <div className="field">
            <label htmlFor="audience">A quién</label>
            <select id="audience" name="audience" defaultValue="all">
              <option value="all">Todos</option>
              <option value="business">Solo dueños de negocio</option>
            </select>
          </div>
          <button className="cta" type="submit">Enviar notificación</button>
          <small className="sub">Se envía al momento. Úsala con cuidado: muchas notificaciones hacen que la gente las apague.</small>
        </form>
      </Sec>

      <Sec title="Enviadas" last>
        {hist.length === 0 ? (
          <p className="sub">Todavía no has enviado ninguna.</p>
        ) : (
          <SmartList>
            {hist.map((b) => (
              <div key={b.id} className="drow">
                <div className="top"><span className="t">{b.title}</span><span className="m">{fdate(b.created_at)}</span></div>
                <span className="m">{b.body}</span>
                <span className="m">{b.audience === 'business' ? 'Negocios' : 'Todos'} · {b.sent} recibidas{b.failed ? ` · ${b.failed} fallaron` : ''}</span>
              </div>
            ))}
          </SmartList>
        )}
      </Sec>
      </ZohoFrame>
      <PanelShortcuts base="/admin" tab="push" tabs={ADMIN_V3_TABS} />
    </>
  );
}
