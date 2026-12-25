import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/auth';
import { adminId } from '@/lib/importer/admin';
import { getCommonsPhoto, downloadCommonsPhoto } from '@/lib/importer/commons-photo';

// Trabajo largo: no depende del límite corto del resto del sitio.
export const maxDuration = 300;

const json = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  if (!(await adminId())) return json('No autorizado', 401);
  const c = db();
  if (!c) return json('No se pudo conectar con el importador.', 503);
  const body = await req.json().catch(() => null);
  if (body?.confirma_foto !== true) return json('Confirma que esta foto corresponde al negocio y a la ubicación.', 400);
  const id = body?.candidate_id;
  if (typeof id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))
    return json('Selecciona un candidato pendiente.', 400);
  const { data: row, error } = await c.from('import_candidates').select('datos,nombre').eq('id',id).eq('estado','pendiente').maybeSingle();
  if (error) return json('No se pudo consultar el candidato.', 503);
  if (!row || !row.datos || typeof row.datos !== 'object' || row.nombre !== body.confirmed_name)
    return json('El nombre o estado de esta ficha cambió. Vuelve a revisarla.', 409);
  if (Array.isArray(row.datos.fotos) && row.datos.fotos.some((f: { licencia_verificada?: string })=>f?.licencia_verificada === 'commons-v1'))
    return json('Esta ficha ya tiene una foto de Commons revisada.', 409);
  try {
    const photo = await getCommonsPhoto(body?.url);
    if (!photo) return json('No se pudo verificar el autor, fuente y licencia de esa foto.', 422);
    if (photo.revision !== body?.revision) return json('El archivo o sus créditos cambiaron. Vuelve a verificar la foto.', 409);
    const file = await downloadCommonsPhoto(photo);
    const path = `importer/${id}/${crypto.randomUUID()}.${file.ext}`;
    const bucket = c.storage.from('listing-photos');
    const { error: uploadError } = await bucket.upload(path, file.bytes, { contentType:file.type, cacheControl:'3600', upsert:false });
    if (uploadError) return json('No se pudo alojar la foto en Pichea.',503);
    const { data: storage } = bucket.getPublicUrl(path);
    const foto = { url: storage.publicUrl, fuente:'osm_wikimedia', atribucion:photo.author, atribucion_url:photo.source,
      licencia:photo.license, licencia_url:photo.licenseUrl, licencia_verificada:'commons-v1', puede_guardarse:true };
    const change = await c.from('import_candidates').update({datos:{ ...row.datos, fotos:[foto,...(Array.isArray(row.datos.fotos)?row.datos.fotos:[])] }})
      .eq('id',id).eq('estado','pendiente').eq('datos',JSON.stringify(row.datos)).select('id').maybeSingle();
    if (change.error) {
      // The write might have succeeded; leave storage intact rather than break a candidate's new photo.
      return json('No se pudo confirmar el cambio. Recarga el candidato para verificarlo antes de reintentar.', 503);
    }
    if (!change.data) {
      await bucket.remove([path]);
      return json('La ficha cambió mientras se verificaba la foto. Recarga y revísala otra vez.', 409);
    }
    revalidatePath('/admin/importer');
    return NextResponse.json({ foto });
  } catch {
    return json('No se pudo descargar la imagen verificada de Commons. No se publicó nada.', 503);
  }
}
