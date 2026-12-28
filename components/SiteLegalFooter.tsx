import Link from 'next/link';

/** Enlaces legales visibles en teléfono y en la versión de computadora. */
export default function SiteLegalFooter() {
  return (
    <nav className="site-legal" aria-label="Información legal">
      <Link href="/sobre-nosotros">Sobre nosotros</Link>
      <Link href="/contacto">Contacto</Link>
      <Link href="/terminos">Términos</Link>
      <Link href="/privacidad">Privacidad</Link>
    </nav>
  );
}
