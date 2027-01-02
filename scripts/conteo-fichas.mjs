// Resumen en el log del build: cuántas fichas hay y en qué estado. Solo lee, y solo totales (sin datos personales).
export async function contarFichas(sql, momento) {
  const di = (k, v) => console.log(`[conteo ${momento}] ${k}: ${JSON.stringify(v)}`);
  const pasos = {
    estado: () => sql`select status, count(*)::int n, count(photo_url)::int con_foto, count(owner_id)::int con_dueno, count(phone)::int con_tel from public.listings group by 1 order by 1`,
    creadas: () => sql`select created_at::date::text dia, status, (owner_id is not null) dueno, count(*)::int n from public.listings group by 1,2,3 having count(*) >= 10 or min(created_at) > now() - interval '5 days' order by 1 desc limit 40`,
    candidatos: () => sql`select estado, created_at::date::text dia, count(*)::int n from public.import_candidates group by 1,2 order by 2 desc, 3 desc limit 40`,
    categorias_espera: () => sql`select category, count(*)::int n from public.listings where status='pending' group by 1 order by 2 desc limit 30`,
    lotes: () => sql`select id, applied_at, detail from public.content_batches`,
  };
  for (const [k, f] of Object.entries(pasos)) await f().then((r) => di(k, r)).catch((e) => di(k, `no disponible (${e.code || 'error'})`));
}
