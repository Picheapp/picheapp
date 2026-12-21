type Listing = { owner_id: string | null; status: string };
type Actor = { userId: string; isAdmin: boolean };

/** "Pendiente" removes the public card and requires a new administrator review to publish it again. */
export const LISTING_TAKEDOWN_PATCH = { status: 'pending' } as const;

export function listingTakedownAllowed(listing: Listing | null, actor: Actor) {
  return Boolean(actor.userId && listing?.status === 'approved' && (actor.isAdmin || listing.owner_id === actor.userId));
}

export function listingTakedownResultUrl(source: string | undefined, isAdmin: boolean, result?: 'retirada' | 'error') {
  const menu = isAdmin && source === 'admin' ? '/admin' : '/panel';
  return `${menu}?tab=negocios${result ? `&visibilidad=${result}` : ''}`;
}
