import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { audit, db } from '@/lib/auth';
import { adminId } from '@/lib/importer/admin';
import { CATALOG_PAGE_SIZE, readCatalogPage } from '@/lib/importer/refresh-picker';
import { leerWebOficialVerificada } from '@/lib/importer/web';
import { compareListing, confirmedPatch, sameSource, searchText, sourceLink, type RefreshRow } from '@/lib/importer/refresh-plan';

// Trabajo largo: no depende del límite corto del resto del sitio.
export const maxDuration = 300;

const columns = 'id,status,name,town,phone,address,hours,website,category';
const statuses = ['approved','pending'];
const jsonError = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(req:Request) {
  if (!await adminId()) return jsonError('No autorizado.',401);
  const c=db();
  if (!c) return jsonError('No se pudo abrir el directorio.',503);
  const params=new URL(req.url).searchParams;
  if (params.get('catalog')==='1') {
    const page=readCatalogPage(params.get('page'));
    if (page===null) return jsonError('Página inválida.',400);
    const start=page*CATALOG_PAGE_SIZE;
    const {data,error}=await c.from('listings').select('id,name,town,website,status')
      .in('status',statuses).order('name').order('id').range(start,start+CATALOG_PAGE_SIZE-1);
    if (error) return jsonError('No se pudo cargar el listado de negocios.',503);
    const listings=data??[];
    return NextResponse.json({listings,nextPage:listings.length===CATALOG_PAGE_SIZE ? page+1 : null});
  }
  const term=searchText(params.get('q'));
  if (term.length<2) return NextResponse.json({listings:[]});
  const {data,error}=await c.from('listings').select('id,name,town,website,status')
    .in('status',statuses).ilike('name',`%${term}%`).order('name').limit(20);
  return error ? jsonError('No se pudieron buscar fichas.',503) : NextResponse.json({listings:data??[]});
}

export async function POST(req:Request) {
  const uid=await adminId();
  if (!uid) return jsonError('No autorizado.',401);
  const c=db();
  if (!c) return jsonError('No se pudo abrir el directorio.',503);
  const b=await req.json().catch(()=>null);
  if (!b || typeof b.id!=='string' || !/^[a-z0-9_-]{1,100}$/i.test(b.id) ||
       (b.action!=='preview' && b.action!=='apply')) return jsonError('Selecciona una ficha válida.',400);
  const r=await c.from('listings').select(columns).eq('id',b.id).in('status',statuses).maybeSingle();
  if (r.error) return jsonError('No se pudo leer la ficha.',503);
  if (!r.data || !r.data.town) return jsonError('La ficha no está disponible o no identifica un municipio.',404);
  const row=r.data as RefreshRow & {category:string};
  const current=sourceLink(row.website), entered=sourceLink(typeof b.source==='string'?b.source.trim():null);
  const source=entered??current;
  if (!source || (b.source && !entered) || (current && !sameSource(current,source)))
    return jsonError('Usa una página del sitio oficial del negocio. No se admiten redes, directorios ni dominios distintos al registrado.',422);
  let result;
  try {
    result=await leerWebOficialVerificada(source.href,row.category,row.town!,u=>Boolean(sourceLink(u.href) && sameSource(source,u)));
  } catch {
    return jsonError('No se pudo leer esa página oficial. Prueba con la página donde el negocio publica su dirección y teléfono.',422);
  }
  const cambios=compareListing(row,{...result.negocio,municipalityVerified:result.municipioVerificado});
  if (b.action==='preview') return NextResponse.json({changes:cambios,source:result.negocio.sitio_web});
  if (b.confirm!==true || b.reviewedSource!==result.negocio.sitio_web) return jsonError('Revisa y confirma nuevamente la fuente y los cambios.',409);
  const patch=confirmedPatch(cambios,b.selected);
  if (!patch) return jsonError('La ficha o la fuente cambió. Vuelve a comparar antes de aplicar.',409);
  let update = c.from('listings').update(patch).eq('id',row.id).eq('status',row.status);
  // Freeze all identity and reviewed fields, including fields that were used only to verify the branch.
  for (const field of ['name','town','website','phone','address','hours'] as const) {
    const prior=row[field];
    update=prior===null ? update.is(field,null) : update.eq(field,prior);
  }
  const written=await update.select('id').maybeSingle();
  if (written.error || !written.data) return jsonError('No se pudo confirmar el cambio. Recarga la ficha y revisa sus datos antes de reintentar.',409);
  await audit(uid,'importer.listing.refresh',row.id);
  revalidatePath(`/negocio/${row.id}`);
  revalidatePath('/admin');
  revalidatePath('/');
  return NextResponse.json({updated:Object.keys(patch)});
}
