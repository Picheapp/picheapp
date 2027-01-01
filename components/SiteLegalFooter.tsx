import Link from 'next/link';

/** Enlaces legales visibles en teléfono. En el inicio se ocultan para conservar el aspecto de producción. */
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
