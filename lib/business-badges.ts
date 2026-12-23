type BusinessBadge = 'Perfil reclamado' | 'Verificado' | 'Horario publicado';

export function businessBadges(
  listing: { claimed?: boolean | null; owner_id?: string | null; verified?: boolean | null },
  hasHours: boolean,
): BusinessBadge[] {
  const badges: BusinessBadge[] = [];
  if (listing.claimed === true && listing.owner_id?.trim()) badges.push('Perfil reclamado');
  else if (listing.verified === true) badges.push('Verificado');
  if (hasHours) badges.push('Horario publicado');
  return badges;
}
