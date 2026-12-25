type BusinessLinksInput = {
  id: string;
  status: string;
  phone?: string | null;
  whatsapp?: string | null;
  website?: string | null;
};

function contactNumber(value?: string | null) {
  const input = value?.trim() || '';
  if (!/^\+?[\d\s().-]+$/.test(input)) return null;
  const digits = input.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  return (input.startsWith('+') ? '+' : '') + digits;
}

function websiteLink(value?: string | null) {
  const raw = value?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password && parsed.hostname.includes('.') ? parsed.href : null;
  } catch {
    return null;
  }
}

export function previewLinks(l: BusinessLinksInput) {
  const phone = contactNumber(l.phone);
  const whatsapp = contactNumber(l.whatsapp);
  const digits = whatsapp?.replace(/^\+/, '');
  return {
    publicHref: l.status === 'approved' ? `/negocio/${encodeURIComponent(l.id)}` : null,
    phoneHref: phone ? `tel:${phone}` : null,
    whatsappHref: digits && digits.length >= 10 ? `https://wa.me/${digits.length === 10 && !whatsapp?.startsWith('+') ? '1' : ''}${digits}` : null,
    websiteHref: websiteLink(l.website),
  };
}
