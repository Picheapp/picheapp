export function brandedBookingPath(id:string) {
  return `/negocio/${encodeURIComponent(id)}?vista=reservas`;
}

export function bookingReturnPath(id:string, view:unknown) {
  return view === 'marca' ? brandedBookingPath(id) : `/negocio/${encodeURIComponent(id)}`;
}

export function bookingErrorPath(returnPath:string, error:string) {
  return returnPath + (returnPath.includes('?') ? '&' : '?') + new URLSearchParams({ error }).toString() + '#reservar';
}
