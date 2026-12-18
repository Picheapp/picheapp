/** Only presentation fields of the signed-in account are used in the mobile header. */
export function mobileAccount(metadata: Record<string, unknown> | null | undefined, email?: string | null) {
  const name = [metadata?.full_name, metadata?.name, metadata?.preferred_username]
    .find(v => typeof v === 'string' && v.trim()) as string | undefined;
  const displayName = name?.trim().slice(0, 100) || email?.split('@')[0]?.slice(0, 80) || '';
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map(word => [...word][0]?.toLocaleUpperCase()).join('');
  let avatar: string | null = null;
  for (const raw of [metadata?.avatar_url, metadata?.picture]) {
    if (typeof raw !== 'string' || raw.length > 2048) continue;
    try {
      const url = new URL(raw);
      if (url.protocol === 'https:' && !url.username && !url.password) { avatar = url.href; break; }
    } catch {}
  }
  return { displayName, initials, avatar };
}
