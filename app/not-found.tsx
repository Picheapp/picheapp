import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="empty" style={{ paddingTop: 120 }}>
      <h1 style={{ fontSize: 22, color: '#151A23' }}>No encontramos esa página</h1>
      <p>Puede que el negocio ya no esté en Pichea.</p>
      <Link href="/" className="cta" style={{ height: 48, fontSize: 15, marginTop: 16 }}>
        Volver al inicio
      </Link>
    </div>
  );
}
