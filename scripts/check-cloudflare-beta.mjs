import env from '@next/env';

env.loadEnvConfig(process.cwd(), false);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const ref = url.match(/^https:\/\/([a-z0-9-]+)\.supabase\.co\/?$/i)?.[1];
if (url && (!ref || ref === 'fyxmsqeciembhosdhfyy' || ref !== process.env.PICHEA_BETA_SUPABASE_PROJECT_REF)) {
  throw new Error('Usa una URL de Supabase y un project ref aislados para la beta.');
}
if (['POSTGRES_URL', 'POSTGRES_URL_NON_POOLING', 'DATABASE_URL', 'PICHEA_MIGRATION_PRODUCTION_DATABASE_URL',
  'STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','SUPABASE_SECRET_KEY','SUPABASE_SERVICE_ROLE_KEY',
  'RESEND_API_KEY','TWILIO_AUTH_TOKEN','GOOGLE_PLACES_API_KEY','AI_GATEWAY_API_KEY'].some(name => process.env[name])) {
  throw new Error('El build beta no utiliza claves privadas ni conexiones SQL; usa secretos de runtime aislados en Wrangler.');
}
