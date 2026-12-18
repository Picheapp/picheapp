import { weatherTowns } from './weather-towns';
export const CASE_STATES={submitted:'Recibida',reviewing:'En revisión',resolved:'Resuelta',closed:'Cerrada'} as const;
export const CASE_STATES_EN={submitted:'Submitted',reviewing:'In review',resolved:'Resolved',closed:'Closed'} as const;
export const CASE_CATEGORIES={service:'Servicio o atención',cancellation:'Cancelación',billing:'Facturación o cobro',quality:'Calidad o producto',other:'Otro'} as const;
export const CASE_CATEGORIES_EN={service:'Service or support',cancellation:'Cancellation',billing:'Billing or charge',quality:'Quality or product',other:'Other'} as const;
export const ALERT_TYPES={events:'Nuevos eventos',deals:'Nuevas ofertas',reminders:'Recordatorios de calendario'} as const;
export const ALERT_TYPES_EN={events:'New events',deals:'New offers',reminders:'Calendar reminders'} as const;
export function validDay(v:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
export function validTime(v:string){return !v||/^([01]\d|2[0-3]):[0-5]\d$/.test(v);}
export function townName(v:string){return v===''?'':weatherTowns.find(t=>t.name===v)?.name??null;}
export const townKey=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export const matchesTown=(candidate:string|null|undefined,town:string)=>!town||townKey(candidate||'')===townKey(town);
export function caseCanMessage(state:string){return state==='submitted'||state==='reviewing';}
export function nextCaseStates(state:string){return state==='submitted'?['reviewing','resolved','closed']:state==='reviewing'?['resolved','closed']:state==='resolved'?['closed','reviewing']:[];}
export function monthDates(month:string){if(!/^\d{4}-\d{2}$/.test(month)||!validDay(month+'-01'))return [];const d=new Date(month+'-01T12:00:00Z'),days=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();return [...Array(d.getUTCDay()).fill(null),...Array.from({length:days},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))] as (string|null)[];}
