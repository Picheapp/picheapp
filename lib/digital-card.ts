export const kinds = {
  business: 'Negocio',
  provider: 'Proveedor de servicios',
  manager: 'Gerente',
  employee: 'Empleado',
};
export const stages = { new: 'Nuevo', contacted: 'Contactado', closed: 'Cerrado' };
export type Lead = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  job: string | null;
  stage: keyof typeof stages;
  notes: string | null;
  follow_up: string | null;
  source: string;
  created_at: string;
  card_id: string | null;
};
export function contactCSV(rows: Lead[]) {
  function cell(input: string | null) {
    let value = input ?? '';
    if (/^[\s\u0000-\u001f]*[=+@-]/.test(value)) value = "'" + value;
    return '"' + value.replaceAll('"', '""') + '"';
  }
  return (
    '\ufeff' +
    [
      [
        'Nombre',
        'Correo',
        'Teléfono',
        'Empresa',
        'Puesto',
        'Etapa',
        'Seguimiento',
        'Notas',
        'Origen',
        'Fecha',
        'Tarjeta',
      ],
      ...rows.map((x) => [
        x.name,
        x.email,
        x.phone,
        x.company,
        x.job,
        stages[x.stage],
        x.follow_up,
        x.notes,
        x.source,
        x.created_at,
        x.card_id,
      ]),
    ]
      .map((row) => row.map(cell).join(','))
      .join('\r\n')
  );
}
export function scanFields(data: unknown) {
  const obj = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  return Object.fromEntries(
    ['name', 'email', 'phone', 'company', 'job'].map((k) => [
      k,
      typeof obj[k] === 'string' ? obj[k].trim().slice(0, k === 'email' ? 254 : 100) : '',
    ]),
  );
}
