export type TaxMode = 'unset' | 'none' | 'add' | 'included';
export function parseCents(value: string) {
 const cleaned = value.trim().replace(',', '.');
 if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(cleaned)) return null;
 const [whole, decimal=''] = cleaned.split('.');
 return Number(whole) * 100 + Number(decimal.padEnd(2,'0'));
}
export function taxRate(value: string) {
 const bp=parseCents(value);
 return bp != null && bp <= 10_000 ? bp : null;
}
export function canEditListingTax(session:{userId:string;isAdmin:boolean},ownerId:string|null) {
 return Boolean(session.userId && (session.isAdmin || ownerId===session.userId));
}
export function taxBreakdown(cents:number|null,mode:TaxMode,bp:number|null) {
 if (cents==null || !Number.isSafeInteger(cents) || cents<0 || cents>999_999_999) return null;
 if (mode==='none') return {subtotal:cents,tax:0,total:cents};
 if ((mode!=='add' && mode!=='included') || bp==null || !Number.isInteger(bp) || bp<0 || bp>10_000) return null;
 const denom = mode==='add' ? 10_000 : 10_000+bp;
 const tax=Math.floor((2*cents*bp+denom)/(2*denom));
 return mode==='add' ? {subtotal:cents,tax,total:cents+tax} : {subtotal:cents-tax,tax,total:cents};
}
