// Prueba manual de Places en el preview del importador. No guarda fichas ni muestra la clave.
const branch = 'feature/importador-negocios-panel';
if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== branch) {
  console.error('PICHEA_PLACES_PROBE wrong_environment');
  process.exit(2);
}
const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
if (!key) console.log('PICHEA_PLACES_PROBE missing');
else try {
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(12000),
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.attributions' },
    body: JSON.stringify({ textQuery: 'cafeterías en San Juan, Puerto Rico', languageCode: 'es', regionCode: 'PR', pageSize: 1 }),
  });
  const data = await r.json().catch(() => ({}));
  const reason = (data.error?.details ?? []).find(x => typeof x.reason === 'string')?.reason;
  console.log('PICHEA_PLACES_PROBE status=' + r.status + ' results=' + (Array.isArray(data.places) ? data.places.length : 0)
    + (typeof reason === 'string' && /^[A-Z_]+$/.test(reason) ? ' reason=' + reason : ''));
} catch {
  console.log('PICHEA_PLACES_PROBE network_error');
}
