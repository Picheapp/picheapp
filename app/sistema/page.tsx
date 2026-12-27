import ZohoFrame from '@/components/panel/ZohoFrame';
import PanelShortcuts from '@/components/PanelShortcuts';
import { DashHero, DTabs, Kpis, Notice, Sec } from '@/components/Dash';
import { db, ftime, getSettings, requireSys, ROLE_LABEL, type Role } from '@/lib/auth';
import { hasStripe, hasStripeWebhook } from '@/lib/stripe';
import { saveSettings, setRole } from '@/app/actions/more';
import { Conexiones, Dinero, Marca, Moderacion, Respaldo, SaludExtra, Usuarios } from './Extra';

export const metadata = { title: 'Sistema — Pichea' };
export const dynamic = 'force-dynamic';

const TABLES = ['listings', 'profiles', 'bookings', 'reviews', 'favorites', 'conversations', 'messages', 'claims', 'classifieds', 'tasks', 'quotes', 'events', 'tickets', 'payments', 'notifications', 'audit_log'];

const FEATURES: [string, string][] = [
  ['feature_marketplace', 'Clasificados (Market)'],
  ['feature_tasks', 'Servicios y cotizaciones'],
  ['feature_events', 'Eventos y boletos'],
  ['feature_chat', 'Chat'],
  ['feature_reviews', 'Reseñas'],
  ['feature_business_trial', 'Prueba gratis para negocios (sin cobros)'],
];

export default async function Sistema({ searchParams }: { searchParams: Promise<{ tab?: string; ok?: string; error?: string; q?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab || 'resumen';
  const se = await requireSys();
  const c = db();
  const st = await getSettings();

  const counts: Record<string, number | null> = {};
  let dbOk = false;
  let roleCounts: Record<string, number> = {};
  let audit: { id: number; actor: string; action: string; target: string | null; created_at: string }[] = [];
  let admins: { email: string; role: Role }[] = [];
  if (c) {
    const res = await Promise.all(TABLES.map((t) => c.from(t).select('*', { count: 'exact', head: true })));
    TABLES.forEach((t, i) => (counts[t] = res[i].error ? null : res[i].count || 0));
    dbOk = res.every((r) => !r.error);
    const { data: roles } = await c.from('profiles').select('role');
    roleCounts = ((roles as { role: string }[]) || []).reduce<Record<string, number>>((a, r) => ((a[r.role] = (a[r.role] || 0) + 1), a), {});
    const { data: au } = await c.from('audit_log').select('*').order('created_at', { ascending: false }).limit(100);
    audit = (au as typeof audit) || [];
    const { data: ad } = await c.from('profiles').select('email,role').in('role', ['admin', 'sysadmin']);
    admins = (ad as typeof admins) || [];
  }

  const env = [
    ['Base de datos (Supabase)', Boolean(c) && dbOk, 'Conectada vía Vercel Marketplace'],
    ['Llave de servicio Supabase', Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY), 'Necesaria para paneles y moderación'],
    ['ADMIN_EMAILS', Boolean(process.env.ADMIN_EMAILS), process.env.ADMIN_EMAILS ? 'Configurado' : 'Falta'],
    ['Stripe (pagos con tarjeta)', hasStripe(), hasStripe() ? 'Activo' : 'Añade STRIPE_SECRET_KEY en Vercel'],
    ['Stripe (webhook de pagos)', hasStripeWebhook(), hasStripeWebhook() ? 'Confirmación automática activa' : 'Añade STRIPE_WEBHOOK_SECRET en Vercel'],
    ['URL del sitio', true, process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || 'pichea-app.vercel.app'],
    ['Región', true, process.env.VERCEL_REGION || 'iad1'],
  ] as const;

  const dashboardTabs = [
    { key: 'resumen', label: 'Estado' },
    { key: 'conexiones', label: 'Llaves' },
    ...(process.env.PICHEA_CONNECT_ENABLED === '1' ? [{ key:'connect', label:'PICHEA Connect', href:'/sistema/connect' }, { key:'connect-cards', label:'Tarjetas digitales', href:'/sistema/connect/tarjetas' }] : []),
    { key: 'dinero', label: 'Dinero' },
    { key: 'moderacion', label: 'Moderación' },
    { key: 'usuarios', label: 'Usuarios' },
    { key: 'marca', label: 'Inicio y marca' },
    { key: 'respaldo', label: 'Respaldo' },
    { key: 'roles', label: 'Roles' },
    { key: 'ajustes', label: 'Ajustes' },
    { key: 'auditoria', label: 'Auditoría' },
  ];

  return (
    <>
      <DashHero title="Sistema" subtitle="Control total de la plataforma" s={se} active="/sistema" />
      <DTabs
        base="/sistema"
        tab={tab}
        tabs={dashboardTabs}
        desktopOnly
      />
      <ZohoFrame base="/sistema" tab={tab} tabs={dashboardTabs} subtitle="Control total de la plataforma">
      {sp.ok && <Notice>Guardado.</Notice>}
      {sp.error === 'noexiste' && <Notice kind="err">Ese email no tiene cuenta en Pichea todavía. Pídele que se registre primero.</Notice>}

      {tab === 'conexiones' && <Conexiones />}
      {tab === 'dinero' && c && <Dinero c={c} commission={Number(st.commission_pct) || 0} />}
      {tab === 'moderacion' && c && <Moderacion c={c} />}
      {tab === 'usuarios' && c && <Usuarios c={c} q={sp.q} />}
      {tab === 'marca' && <Marca st={st} />}
      {tab === 'respaldo' && <Respaldo />}

      {tab === 'resumen' && (
        <>
          {c && <SaludExtra c={c} />}
          <Sec title="Salud del sistema">
            <div className="panel" style={{ padding: '4px 18px' }}>
              {env.map(([k, ok, note]) => (
                <div key={k} className="health">
                  <span>
                    {k}
                    <br />
                    <small className="sub">{note}</small>
                  </span>
                  <b className={ok ? 'ok' : 'bad'}>{ok ? '● OK' : '● Falta'}</b>
                </div>
              ))}
              <div className="health">
                <span>Modo mantenimiento</span>
                <b className={st.maintenance === 'on' ? 'warn' : 'ok'}>{st.maintenance === 'on' ? '● Activo' : '● Apagado'}</b>
              </div>
            </div>
          </Sec>
          <Sec title="Usuarios por rol">
            <Kpis items={(Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ label: ROLE_LABEL[r], value: roleCounts[r] || 0 }))} />
          </Sec>
          <PanelShortcuts base="/sistema" tab={tab} tabs={dashboardTabs} />
          <Sec title="Registros por tabla" last>
            <Kpis items={TABLES.map((t) => ({ label: t, value: counts[t] ?? '—', color: counts[t] === null ? '#9B1C1C' : undefined }))} />
          </Sec>
        </>
      )}

      {tab === 'roles' && (
        <>
          <Sec title="Cambiar rol de un usuario">
            <form action={setRole} className="form panel">
              <div className="field">
                <label htmlFor="email">Email de la cuenta</label>
                <input id="email" name="email" type="email" required placeholder="persona@email.com" />
              </div>
              <div className="field">
                <label htmlFor="role">Rol</label>
                <select id="role" name="role" defaultValue="admin">
                  {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
              </div>
              <button className="cta navy" type="submit" style={{ height: 48, fontSize: 15 }}>
                Asignar rol
              </button>
            </form>
            <div className="info">
              <b>Usuario</b>: reserva, reseña, chatea, compra. <b>Dueño de negocio</b>: panel de negocio. <b>Vendedor</b>: panel de clasificados.{' '}
              <b>Administrador</b>: modera negocios, reclamos, anuncios, eventos, reseñas, usuarios y pagos. <b>Admin del sistema</b>: todo lo anterior + roles, ajustes y auditoría. Los emails en ADMIN_EMAILS siempre son admin del sistema.
            </div>
          </Sec>
          <Sec title="Equipo con acceso" last>
            <div className="list">
              {admins.map((a) => (
                <div key={a.email} className="drow">
                  <div className="top">
                    <span className="t">{a.email}</span>
                    <span className="chip" style={{ background: '#E3EEF8', color: '#2b2b2b' }}>
                      {ROLE_LABEL[a.role]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Sec>
        </>
      )}

      {tab === 'ajustes' && (
        <Sec title="Ajustes de la plataforma" last>
          <form action={saveSettings} className="form panel">
            <input type="hidden" name="business_trial_control" value="1" />
            <div className="field">
              <label htmlFor="banner">Banner en toda la app (vacío = sin banner)</label>
              <input id="banner" name="banner" defaultValue={st.banner} maxLength={200} placeholder="Ej: 🎉 Black Friday: destaca tu negocio a mitad de precio" />
            </div>
            <div className="row gap-8">
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="plan_pro_price">Plan Pro ($/mes)</label>
                <input id="plan_pro_price" name="plan_pro_price" defaultValue={st.plan_pro_price} inputMode="decimal" />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="plan_premium_price">Premium ($/mes)</label>
                <input id="plan_premium_price" name="plan_premium_price" defaultValue={st.plan_premium_price} inputMode="decimal" />
              </div>
            </div>
            <div className="row gap-8">
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="boost_price">Destacar anuncio ($)</label>
                <input id="boost_price" name="boost_price" defaultValue={st.boost_price} inputMode="decimal" />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="booking_deposit">Depósito reservas ($)</label>
                <input id="booking_deposit" name="booking_deposit" defaultValue={st.booking_deposit} inputMode="decimal" />
              </div>
            </div>
            <div className="field">
              <label htmlFor="commission_pct">Comisión de Pichea sobre ventas (%)</label>
              <input id="commission_pct" name="commission_pct" defaultValue={st.commission_pct} inputMode="decimal" />
            </div>
            <span style={{ fontWeight: 800, fontSize: 14 }}>Módulos</span>
            {FEATURES.map(([k, label]) => (
              <label key={k} className="row gap-8" style={{ fontWeight: 600, fontSize: 14 }}>
                <input type="checkbox" name={k} defaultChecked={st[k] === 'on'} style={{ width: 20, height: 20 }} /> {label}
              </label>
            ))}
            <label className="row gap-8" style={{ fontWeight: 600, fontSize: 14 }}>
              <input type="checkbox" name="booking_online_pay" defaultChecked={st.booking_online_pay === 'on'} style={{ width: 20, height: 20 }} /> Cobrar reservas con tarjeta en Pichea (el cliente puede pagar en el último paso; Pichea recibe el dinero y luego le paga al negocio)
            </label>
            <label className="row gap-8" style={{ fontWeight: 700, fontSize: 14, color: '#9B1C1C' }}>
              <input type="checkbox" name="maintenance" defaultChecked={st.maintenance === 'on'} style={{ width: 20, height: 20 }} /> Modo mantenimiento (muestra aviso en toda la app)
            </label>
            <button className="cta" type="submit" style={{ height: 50, fontSize: 15 }}>
              Guardar ajustes
            </button>
          </form>
        </Sec>
      )}

      {tab === 'auditoria' && (
        <Sec title="Auditoría (últimas 100 acciones)" last>
          {audit.length === 0 ? (
            <div className="panel">
              <p>Todavía no hay acciones registradas.</p>
            </div>
          ) : (
            <div className="list">
              {audit.map((a) => (
                <div key={a.id} className="drow">
                  <div className="top">
                    <span className="t" style={{ fontSize: 14 }}>{a.action}</span>
                    <span className="m">{ftime(a.created_at)}</span>
                  </div>
                  <span className="m">
                    {a.actor}
                    {a.target ? ` → ${a.target}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Sec>
      )}
      {tab !== 'resumen' && <PanelShortcuts base="/sistema" tab={tab} tabs={dashboardTabs} />}
      </ZohoFrame>
    </>
  );
}

