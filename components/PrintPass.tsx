'use client';

export default function PrintPass() {
  return (
    <div style={{ textAlign: 'center', marginTop: 16 }}>
      <style>{'@media print { .print-pass, nav, header, footer {display:none!important} .ticket {break-inside:avoid;color:black;background:white} }'}</style>
      <button className="btn-s navy print-pass" type="button" onClick={() => window.print()}>Imprimir o guardar en PDF</button>
    </div>
  );
}
