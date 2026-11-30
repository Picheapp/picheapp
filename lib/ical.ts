import { createHash } from 'node:crypto';

/** Token secreto por negocio para el enlace iCal (no adivinable). */
export function icalToken(id: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || 'pichea';
  return createHash('sha256').update(`ical:${id}:${secret}`).digest('hex').slice(0, 24);
}
