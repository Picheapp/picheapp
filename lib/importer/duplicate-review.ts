type Identity = {address?: string|null; phone?: string|null; placeId?: string|null};
function streetNumber(s?:string|null) {
  if (!s) return null;
  const street=s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(',')[0];
  if (!/[a-z]{3}/.test(street) || /\b(?:po box|p o box|apartado)\b/.test(street)) return null;
  const n=street.match(/^\s*(\d{1,5})\b/) ?? street.match(/\b(?:#|num\.?\s*)(\d{1,5})\b/);
  return n ? String(Number(n[1])) : null;
}
function localPhone(s?:string|null) {
  const n=s?.replace(/\D/g,'').replace(/^1(?=\d{10}$)/,'');
  return n?.length===10 ? n : null;
}
/** Conservative: normal formatting or an unverified alternate phone does not turn a duplicate into a new listing. */
export function canSeparateDuplicate(found:Identity,current:Identity) {
  if (found.placeId && found.placeId === current.placeId) return false;
  const a=streetNumber(found.address), b=streetNumber(current.address);
  if (!a || !b || a===b) return false;
  const p=localPhone(found.phone), q=localPhone(current.phone);
  return Boolean((found.placeId && current.placeId && found.placeId!==current.placeId) || (p && q && p!==q));
}
