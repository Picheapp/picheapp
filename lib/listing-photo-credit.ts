/** Legacy listings store either the original source page or a plain author name. Neither implies a license. */
export function listingPhotoCredit(value?: string | null): { href: string | null; label: string; license?: string; licenseUrl?: string } | null {
  const credit = value?.trim();
  if (!credit || credit.length > 1500 || /[\u0000-\u001f\u007f]/.test(credit)) return null;
  if (credit.startsWith('{')) {
    try {
      const { v, source, author, license, licenseUrl } = JSON.parse(credit);
      if (v !== 'commons-v1' || typeof source !== 'string' || !source.startsWith('https://commons.wikimedia.org/wiki/File:') ||
          typeof author !== 'string' || !author.trim() || author.length > 200) return null;
      const labels: Record<string,string> = {
        'https://creativecommons.org/licenses/by/2.0/':'CC BY 2.0',
        'https://creativecommons.org/licenses/by/2.5/':'CC BY 2.5',
        'https://creativecommons.org/licenses/by/3.0/':'CC BY 3.0',
        'https://creativecommons.org/licenses/by-sa/2.0/':'CC BY-SA 2.0',
        'https://creativecommons.org/licenses/by-sa/2.5/':'CC BY-SA 2.5',
        'https://creativecommons.org/licenses/by-sa/3.0/':'CC BY-SA 3.0',
        'https://creativecommons.org/licenses/by/4.0/':'CC BY 4.0',
        'https://creativecommons.org/licenses/by-sa/4.0/':'CC BY-SA 4.0',
        'https://creativecommons.org/publicdomain/zero/1.0/':'CC0 1.0',
      };
      if (!Object.hasOwn(labels, licenseUrl) || license !== labels[licenseUrl]) return null;
      const parsedSource = listingPhotoCredit(source);
      return parsedSource?.href ? { href: parsedSource.href, label: author, license, licenseUrl } : null;
    } catch { return null; }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(credit) || /^[\/\\]/.test(credit)) {
    if (!/^https:\/\//i.test(credit)) return null;
    try {
      const url = new URL(credit);
      const host = url.hostname.toLowerCase();
      if (url.protocol !== 'https:' || url.username || url.password || url.port ||
          !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) || /\.(local|localhost|test|invalid|internal)$/.test(host)) return null;
      const commons = host === 'commons.wikimedia.org' && /^\/wiki\/File:/i.test(url.pathname);
      return { href: url.href, label: commons ? 'Wikimedia Commons' : 'Fuente original' };
    } catch {
      return null;
    }
  }
  return { href: null, label: credit.slice(0, 200) };
}
