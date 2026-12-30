import { businessLlms } from '@/lib/llms';

export const dynamic = 'force-static';

/** Resumen en Markdown de los servicios para negocios. */
export function GET() {
  return new Response(businessLlms(), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
