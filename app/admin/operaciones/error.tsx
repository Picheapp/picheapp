'use client';
import Link from 'next/link';
export default function ErrorPage({reset}:{reset:()=>void}){
return <section className="section"><h1>No se pudieron cargar las estadísticas</h1><p>Una consulta no se completó. No se muestran cifras incompletas como reales.</p><button className="btn-s" onClick={reset}>Reintentar</button> <Link href="/admin">Volver a administración</Link></section>
}
