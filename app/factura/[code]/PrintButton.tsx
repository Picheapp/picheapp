'use client';

export default function PrintButton() {
  return (
    <button className="cta no-print" type="button" onClick={() => window.print()} style={{ height: 48 }}>
      Imprimir / Guardar PDF
    </button>
  );
}
