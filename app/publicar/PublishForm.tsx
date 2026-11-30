'use client';

import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { WHATSAPP_NUMBER } from '@/lib/config';

export default function PublishForm({ categories }: { categories: { slug: string; label: string }[] }) {
  const params = useSearchParams();
  const isMarket = params.get('tipo') === 'market';
  const [cat, setCat] = useState(params.get('categoria') || categories[0]?.slug || '');

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const label = categories.find((c) => c.slug === cat)?.label || cat;
    const lines = [
      isMarket ? 'Hola Pichea, quiero publicar un anuncio en Market:' : 'Hola Pichea, quiero publicar mi negocio:',
      `Nombre: ${f.get('nombre') || ''}`,
      isMarket ? `Artículo: ${f.get('articulo') || ''}` : `Categoría: ${label}`,
      `Pueblo: ${f.get('pueblo') || ''}`,
      `Teléfono: ${f.get('telefono') || ''}`,
      `Detalles: ${f.get('detalles') || ''}`,
    ];
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank', 'noopener');
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="panel">
        <h3>{isMarket ? 'Vende en Market' : 'Tu negocio en Pichea'}</h3>
        <p>
          {isMarket
            ? 'Llena esto y te ayudamos a publicar tu anuncio verificado.'
            : 'Llena esto y nuestro equipo crea y verifica tu perfil. Te llega por WhatsApp.'}
        </p>
      </div>
      <div className="field">
        <label htmlFor="nombre">{isMarket ? 'Tu nombre' : 'Nombre del negocio'}</label>
        <input id="nombre" name="nombre" required />
      </div>
      {isMarket ? (
        <div className="field">
          <label htmlFor="articulo">¿Qué vendes?</label>
          <input id="articulo" name="articulo" required placeholder="Ej. Jeep Wrangler 2018" />
        </div>
      ) : (
        <div className="field">
          <label htmlFor="categoria">Categoría</label>
          <select id="categoria" value={cat} onChange={(e) => setCat(e.target.value)}>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="field">
        <label htmlFor="pueblo">Pueblo</label>
        <input id="pueblo" name="pueblo" required placeholder="Ej. Bayamón" />
      </div>
      <div className="field">
        <label htmlFor="telefono">Teléfono</label>
        <input id="telefono" name="telefono" type="tel" required placeholder="787 / 939" />
      </div>
      <div className="field">
        <label htmlFor="detalles">Detalles</label>
        <textarea id="detalles" name="detalles" rows={4} placeholder="Horario, precios, redes sociales…" />
      </div>
      <button type="submit" className="cta">
        Enviar por WhatsApp
      </button>
    </form>
  );
}
