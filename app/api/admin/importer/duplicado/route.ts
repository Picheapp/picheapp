import { NextResponse } from 'next/server';
import { db } from '@/lib/auth';
import { adminId } from '@/lib/importer/admin';
import { canSeparateDuplicate } from '@/lib/importer/duplicate-review';
import { prepararDatos } from '@/lib/importer/reglas';
import type { Negocio } from '@/lib/buscador/tipos';

// Trabajo largo: no depende del límite corto del resto del sitio.
export const maxDuration = 300;

export async function POST(req: Request) {
  const uid = await adminId();
  if (!uid) return NextResponse.json({error:'No autorizado'},{status:401});
  const c = db();
  if (!c) return NextResponse.json({error:'No se pudo abrir el directorio.'},{status:500});
  const b = await req.json().catch(()=>null);
  if (!b || typeof b.id !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(b.id)) {
    return NextResponse.json({error:'Ficha inválida.'},{status:400});
  }
  const {data:candidate,error}=await c.from('import_candidates').select('id,datos,solo_google,estado,duplicado_de')
    .eq('id',b.id).eq('estado','repetido').maybeSingle();
  if (error) return NextResponse.json({error:'No se pudo consultar la ficha.'},{status:500});
  if (!candidate?.duplicado_de) return NextResponse.json({error:'Ya no encontramos la ficha para comparar. Recarga la bandeja.'},{status:409});
  const existing=await c.from('listings').select('id,name,address,town,phone,google_place_id').eq('id',candidate.duplicado_de).maybeSingle();
  if (existing.error || !existing.data) return NextResponse.json({error:'No se pudo localizar la ficha existente.'},{status:409});
  const n=prepararDatos({...candidate.datos as Negocio,solo_google:candidate.solo_google??[]});
  const l=existing.data;
  const allow=canSeparateDuplicate({address:n.direccion,phone:n.telefono,placeId:n.google_place_id},{
    address:l.address,phone:l.phone,placeId:l.google_place_id,
  });
  if (b.confirmar_sucursal !== true) {
    return NextResponse.json({existing:{id:l.id,name:l.name,address:l.address,town:l.town,phone:l.phone},canReturnToReview:allow});
  }
  if (!allow) return NextResponse.json({error:'No hay suficiente evidencia de que sean sucursales distintas. Edita la ficha existente o descarta el resultado.'},{status:409});
  if (n.google_place_id) {
    const {data,error}=await c.from('listings').select('id').eq('google_place_id',n.google_place_id).limit(1);
    if (error || data?.length) return NextResponse.json({error:'Esa ubicación ya aparece en Pichea o no se pudo verificar.'},{status:409});
  }
  const {data,error:writeError}=await c.from('import_candidates').update({ estado: 'pendiente', duplicado_de: null, revisado_por: uid, revisado_at: new Date().toISOString() })
    .eq('id',candidate.id).eq('estado','repetido').eq('duplicado_de',candidate.duplicado_de).select('id').maybeSingle();
  return writeError || !data ? NextResponse.json({error:'La ficha cambió. Recarga y vuelve a comparar.'},{status:409}) : NextResponse.json({eligible:true});
}
