'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { createListing } from '@/app/actions';

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="cta" disabled={pending}>
      {pending ? 'Publicando…' : 'Enviar a revisión'}
    </button>
  );
}

export default function ListingForm({
  categories,
  initialCategory,
}: {
  categories: { slug: string; label: string }[];
  initialCategory?: string;
}) {
  const [preview, setPreview] = useState<string | null>(null);

  return (
    <form className="form" action={createListing}>
      <div className="panel">
        <h3>Tu negocio en Pichea</h3>
        <p>Llena los datos. Lo verificamos y lo publicamos, normalmente el mismo día.</p>
      </div>

      <label
        htmlFor="foto"
        style={{
          height: 170,
          borderRadius: 18,
          border: '2px dashed #C5CFDB',
          background: preview ? `center/cover url(${preview})` : '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#4A5568',
          fontWeight: 700,
          fontSize: 14,
          cursor: 'pointer',
        }}
      >
        {preview ? '' : '+ Subir foto principal'}
      </label>
      <input
        id="foto"
        name="foto"
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          setPreview(f ? URL.createObjectURL(f) : null);
        }}
      />

      <div className="field">
        <label htmlFor="nombre">Nombre del negocio</label>
        <input id="nombre" name="nombre" required maxLength={120} />
      </div>
      <div className="field">
        <label htmlFor="categoria">Categoría</label>
        <select id="categoria" name="categoria" defaultValue={initialCategory || categories[0]?.slug}>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="pueblo">Pueblo</label>
        <input id="pueblo" name="pueblo" required placeholder="Ej. Bayamón" />
      </div>
      <div className="field">
        <label htmlFor="direccion">Dirección</label>
        <input id="direccion" name="direccion" placeholder="Calle, número, carretera…" />
      </div>
      <div className="field">
        <label htmlFor="telefono">Teléfono</label>
        <input id="telefono" name="telefono" type="tel" placeholder="787 / 939" />
      </div>
      <div className="field">
        <label htmlFor="whatsapp">WhatsApp (opcional)</label>
        <input id="whatsapp" name="whatsapp" type="tel" placeholder="Si es otro número" />
      </div>
      <div className="field">
        <label htmlFor="detalles">Sobre tu negocio</label>
        <textarea id="detalles" name="detalles" rows={4} placeholder="Qué ofreces, horario, precios…" />
      </div>
      <label className="panel" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
        <input type="checkbox" name="reservas" style={{ width: 22, height: 22 }} />
        <span style={{ fontWeight: 700, fontSize: 14 }}>Quiero recibir reservas por Pichea</span>
      </label>
      <Submit />
    </form>
  );
}
