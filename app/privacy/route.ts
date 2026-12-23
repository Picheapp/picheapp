// Compatibility for the Privacy Policy URL on the existing App Store listing.
export function GET() {
  return new Response(null, { status: 308, headers: { Location: '/privacidad' } });
}
