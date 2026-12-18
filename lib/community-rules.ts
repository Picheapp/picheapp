export const WAITLIST_STATES = ['waiting', 'ready', 'seated', 'cancelled'] as const;
export type WaitlistState = typeof WAITLIST_STATES[number];
export const WAITLIST_LABELS: Record<WaitlistState, string> = {
  waiting: 'En espera', ready: 'Tu turno está listo', seated: 'Atendido', cancelled: 'Cancelado',
};
export function canTransition(from: WaitlistState, to: string): to is WaitlistState {
  return (from === 'waiting' && ['ready', 'seated', 'cancelled'].includes(to)) ||
         (from === 'ready' && ['seated', 'cancelled'].includes(to));
}
export function prDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Puerto_Rico', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  return [part('year'), part('month'), part('day')].join('-');
}
export function validRating(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}
export function guestCount(value: unknown): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 20 ? n : null;
}
export const MAX_REVIEW_MEDIA_BYTES = 3 * 1024 * 1024;
export const REVIEW_MEDIA_TYPES: Record<string,string> = {
  'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4',
};
/** Rechaza tipos declarados cuya firma inicial no coincide. No constituye análisis de malware. */
export function validMediaHeader(mime:string, bytes:Uint8Array):boolean {
  const ascii=(start:number,end:number)=>String.fromCharCode(...bytes.slice(start,end));
  if(mime==='image/jpeg') return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  if(mime==='image/png') return [137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n);
  if(mime==='image/webp') return ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP';
  if(mime==='video/mp4') return ascii(4,8)==='ftyp';
  return false;
}
