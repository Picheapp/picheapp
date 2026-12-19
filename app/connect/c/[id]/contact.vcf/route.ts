import { cardLinks, findCard } from '@/lib/connect-server';
import { formatContact } from '@/lib/connect-card';
export const dynamic = 'force-dynamic';
export async function GET(_req: Request,{params}: {params: Promise<{id:string}>}) {
  const c=await findCard(await params);
  if (!c) return new Response(null,{status:404});
  return new Response(formatContact({name:c.name,company:c.company,role:c.job_title??undefined,
    department:c.department??undefined,email:c.work_email??undefined,telephone:c.work_phone??undefined,website:cardLinks(c).profile}),{
    headers:{'Content-Type':'text/vcard; charset=utf-8','Content-Disposition':'attachment; filename="pichea-connect.vcf"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
  });
}
