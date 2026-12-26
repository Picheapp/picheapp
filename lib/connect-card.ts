const origin = 'https://picheapp.com';
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const cardId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const emailSyntax = /^[^\s<>()@,;:]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
type Contact = { name: string; company?: string; role?: string; department?: string; email?: string; telephone?: string; website?: string };

export function cleanLink(input: string): string | null {
  const value = input.trim();
  if (!value || value.length > 1024 || /[\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function formatPhone(input: string): string | null {
  const value = input.trim();
  if (!/^\+?[\d(). -]+$/.test(value)) return null;
  const digits = value.replace(/\D/g, '');
  if (!value.startsWith('+')) {
    if (digits.length === 10) return '+1' + digits;
    return digits.length === 11 && digits.startsWith('1') ? '+' + digits : null;
  }
  return /^[1-9]\d{7,14}$/.test(digits) ? '+' + digits : null;
}

export function makeShareLinks(id: string, businessSlug: string, cardSlug: string) {
  if (!cardId.test(id) || [businessSlug, cardSlug].some(v => v.length > 60 || !slug.test(v))) throw new Error('Invalid card identifier');
  const stable = origin + '/connect/c/' + id.toLowerCase();
  return {
    profile: origin + '/connect/' + businessSlug + '/' + cardSlug,
    qr: stable + '?from=qr',
    nfc: stable + '?from=nfc',
    vcard: stable + '/contact.vcf',
  };
}

const escape = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[;,]/g, '\\$&').replace(/[\u0000-\u001f\u007f]/g, '');
const byteLength = (value: string) => new TextEncoder().encode(value).length;
function fold(line: string): string {
  const parts: string[] = [];
  let current = '', bytes = 0;
  for (const ch of line) {
    const size = byteLength(ch);
    if (bytes + size > 75) {
      parts.push(current);
      current = ' ';
      bytes = 1;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join('\r\n');
}
export function formatContact(value: Contact) {
  const n = escape(value.name.trim());
  if (!n) throw new Error('Name is required');
  const company = value.company?.trim();
  const department = value.department?.trim();
  const role = value.role?.trim();
  const email = value.email?.trim();
  const phone = value.telephone ? formatPhone(value.telephone) : null;
  const website = value.website ? cleanLink(value.website) : null;
  return [
    'BEGIN:VCARD', 'VERSION:3.0', 'N:;' + n + ';;;', 'FN:' + n,
    ...(company || department ? ['ORG:' + escape(company ?? '') + (department ? ';' + escape(department) : '')] : []),
    ...(role ? ['TITLE:' + escape(role)] : []),
    ...(phone ? ['TEL;TYPE=WORK,VOICE:' + phone] : []),
    ...(email && emailSyntax.test(email) ? ['EMAIL;TYPE=WORK:' + email] : []),
    ...(website ? ['URL:' + escape(website)] : []), 'END:VCARD',
  ].map(fold).join('\r\n') + '\r\n';
}
