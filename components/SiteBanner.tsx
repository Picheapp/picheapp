import { getSettings } from '@/lib/auth';

/** Banner global y aviso de mantenimiento (se controlan en /sistema → Ajustes). */
export default async function SiteBanner() {
  let st: Record<string, string>;
  try {
    st = await getSettings();
  } catch {
    return null;
  }
  if (st.maintenance === 'on') return <div className="banner-top" style={{ background: '#8A5A00' }}>🛠️ Pichea está en mantenimiento. Algunas funciones pueden fallar por unos minutos.</div>;
  if (st.banner) return <div className="banner-top">{st.banner}</div>;
  return null;
}
