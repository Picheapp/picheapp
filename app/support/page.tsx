import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Soporte de PICHEA',
  description: 'Contacta a Pichea LLC para ayuda con la app, tu cuenta o un problema técnico.',
};

const supportEmail = 'picheapp@gmail.com';

export default function SupportPage() {
  return (
    <main style={{ maxWidth: 680, margin: '0 auto', padding: '56px 24px' }}>
      <h1>Soporte de PICHEA</h1>
      <p>¿Te hace falta ayuda con la app, tu cuenta o una publicación? Escríbenos y cuéntanos qué pasó.</p>
      <p><a href={`mailto:${supportEmail}?subject=Soporte%20de%20PICHEA`}>{supportEmail}</a></p>
      <p>Incluye si usas iPhone, iPad o Android y qué estabas intentando hacer. No envíes contraseñas, códigos de acceso ni datos de tu tarjeta.</p>
      <h2>Tu cuenta y privacidad</h2>
      <ul>
        <li><Link href="/eliminar-cuenta">Cómo solicitar la eliminación de tu cuenta</Link></li>
        <li><Link href="/privacidad">Política de privacidad</Link></li>
      </ul>
      <p>Pichea LLC · Puerto Rico</p>
    </main>
  );
}
