'use client';

/** Baja una tabla en CSV (abre en Excel y Google Sheets). */
export default function CsvButton({ name, rows, label = 'Bajar lista' }: { name: string; rows: (string | number)[][]; label?: string }) {
  function save() {
    // Un texto que empieza con = + - @ se abriría como fórmula en Excel.
    const cell = (v: string | number) => { const t = typeof v === 'number' ? String(v) : v.replace(/^[=+\-@\t\r]/, "'$&"); return `"${t.replace(/"/g, '""')}"`; };
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  return <button type="button" className="btn-s ghost kb-csv" onClick={save}>{label}</button>;
}
