import Link from 'next/link';

export default function Off({ name }: { name: string }) {
  return (
    <section className="section">
      <div className="panel">
        <h3>{name} vuelve pronto</h3>
        <p>Esta sección está apagada temporalmente.</p>
        <Link href="/" className="cta" style={{ height: 46, fontSize: 15 }}>
          Ir al inicio
        </Link>
      </div>
    </section>
  );
}
