const PROJECT_REF = /^[a-z0-9]{20}$/;

export function migrationTarget(args, env) {
  if (env.VERCEL || env.VERCEL_ENV || env.CI === 'true') {
    throw new Error('No se permiten migraciones desde builds de Vercel o CI.');
  }

  const [target, confirmation] = args;
  const production = target === 'production';
  if (
    (target !== 'staging' && !production) ||
    (production ? args.length !== 2 || confirmation !== '--confirm-production' : args.length !== 1)
  ) {
    throw new Error('Indica staging o production --confirm-production.');
  }

  const stagingRef = env.PICHEA_MIGRATION_STAGING_PROJECT_REF || '';
  const productionRef = env.PICHEA_MIGRATION_PRODUCTION_PROJECT_REF || '';
  if (!PROJECT_REF.test(stagingRef) || !PROJECT_REF.test(productionRef) || stagingRef === productionRef) {
    throw new Error('Configura dos referencias distintas de Supabase para staging y producción.');
  }

  const url = production ? env.PICHEA_MIGRATION_PRODUCTION_DATABASE_URL : env.PICHEA_MIGRATION_STAGING_DATABASE_URL;
  const expectedHost = `db.${production ? productionRef : stagingRef}.supabase.co`;
  let parsed;
  try {
    parsed = new URL(url || '');
  } catch {
    throw new Error('Falta una URL de Postgres válida para el ambiente seleccionado.');
  }
  if (
    !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
    parsed.hostname !== expectedHost ||
    (parsed.port && parsed.port !== '5432') ||
    parsed.pathname !== '/postgres' ||
    !parsed.username || !parsed.password || parsed.hash
  ) {
    throw new Error('La URL no coincide con la conexión directa del proyecto Supabase seleccionado.');
  }

  // Do not allow connection-string options to override the verified target.
  parsed.search = '';
  return { target, url: parsed.toString() };
}
