import Link from 'next/link';

/** Pie de página de la versión de computadora. En el teléfono y en modo app no se ve. */
export default function DeskFooter() {
  return (
    <footer className="dfoot">
      <div className="dfoot-in">
        <div className="dfoot-brand">
          <div className="logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-192.png" alt="" width={34} height={34} style={{ borderRadius: 10, background: '#000', objectFit: 'cover' }} />
            <span className="logo-word">PICHEA</span>
          </div>
          <p>El directorio de Puerto Rico: negocios verificados, servicios, alquileres, eventos y marketplace.</p>
          <a href="/?app=1" className="dfoot-app">Ver la versión app</a>
        </div>
        <div className="dfoot-col">
          <b>Descubre</b>
          <Link href="/explorar">Categorías</Link>
          <Link href="/eventos">Eventos</Link>
          <Link href="/mapa">Mapa</Link>
          <Link href="/tv">Pichea TV</Link>
          <Link href="/prensa">Prensa</Link>
        </div>
        <div className="dfoot-col">
          <b>Compra y vende</b>
          <Link href="/market">Market</Link>
          <Link href="/clasificados">Clasificados</Link>
          <Link href="/tareas">Servicios</Link>
          <Link href="/comparar">Comparar</Link>
        </div>
        <div className="dfoot-col">
          <b>Negocios</b>
          <Link href="/publicar">Publica tu negocio</Link>
          <Link href="/planes">Planes</Link>
          <Link href="/tarjeta-digital">Digital Card</Link>
          <Link href="/panel/connect">Pichea Connect</Link>
          <Link href="/negocios">Entrar como negocio</Link>
          <Link href="/panel">Mi panel</Link>
          <Link href="/creditos">Créditos de fotos</Link>
          <Link href="/sobre-nosotros">Sobre nosotros</Link>
          <Link href="/contacto">Contacto</Link>
          <Link href="/terminos">Términos</Link>
          <Link href="/privacidad">Privacidad</Link>
          <Link href="/admin/entrar">Admin</Link>
        </div>
      </div>
      <div className="dfoot-bottom">© {new Date().getFullYear()} Pichea · Hecho en Puerto Rico</div>
    </footer>
  );
}
