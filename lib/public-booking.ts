export function acceptsPublicBookings(listing: { status?: string | null; bookable?: boolean | null }) {
  return listing.status === 'approved' && listing.bookable === true;
}
