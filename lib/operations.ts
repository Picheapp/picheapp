import { db, requireSession } from '@/lib/auth';
import { manageableIds } from '@/lib/team';
import { redirect } from 'next/navigation';

export const FLOOR_STATES = {available:'Disponible',occupied:'Ocupada',cleaning:'Limpiando',blocked:'Bloqueada'} as const;
export const CRM_STAGES = {new:'Nuevo',followup:'Seguimiento',returning:'Recurrente',closed:'Cerrado'} as const;
export function formText(fd:FormData,key:string,max=1000):string {return String(fd.get(key)||'').trim().slice(0,max);}
export function int(fd:FormData,key:string,min:number,max:number){const n=Number(fd.get(key));return Number.isInteger(n)&&n>=min&&n<=max?n:null;}
export function uid(s:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);}
export function done(path:string,ok:boolean):never {redirect(path+(path.includes('?')?'&':'?')+'resultado='+(ok?'ok':'error'));}
export async function merchant(fd:FormData,path:string) {
 const se=await requireSession(path),c=db(),id=formText(fd,'listing_id',200);
 if(!c||!id||!(await manageableIds(se)).includes(id)) done(path,false);
 return {se,c,id};
}
export async function isCustomer(c:NonNullable<ReturnType<typeof db>>,listing:string,user:string){
 if(!uid(user))return false;
 const [b,w,m]=await Promise.all([
 c.from('bookings').select('id').eq('listing_id',listing).eq('user_id',user).limit(1),
 c.from('waitlist_entries').select('id').eq('listing_id',listing).eq('user_id',user).limit(1),
 c.from('conversations').select('id').eq('kind','listing').eq('ref',listing).eq('customer_id',user).limit(1),
 ]);
 return Boolean(b.data?.length||w.data?.length||m.data?.length);
}
