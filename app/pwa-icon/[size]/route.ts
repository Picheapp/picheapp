export async function GET(request: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  const asset = ['180', '192', '512'].includes(size) ? size : '192';
  return Response.redirect(new URL('/pwa-icons/' + asset + '.png', request.url), 307);
}
