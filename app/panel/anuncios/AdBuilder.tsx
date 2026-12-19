'use client';

import { useEffect, useMemo, useState } from 'react';
import AdMock from '@/components/AdMock';
import { CTA_LABEL, FORMATS, MIN_BUDGET, MODELS, estimate, type FormatKey, type ModelKey, type Prices } from '@/lib/adFormats';

type L = { id: string; name: string; photo: string | null };
const ICON: Record<ModelKey, string> = { day: '📅', cpm: '👀', cpc: '👆', wa: '💬', lead: '📝' };
const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n % 1 ? 2 : 0 });

/** Crear campaña: 1) dónde sale, 2) cómo pagas, 3) el anuncio. A la derecha se ve cómo queda. */
export default function AdBuilder({ listings, prices, off, stripe, action, mode = 'sandbox', legacy = false }: { listings: L[]; prices: Prices; off: string[]; stripe: boolean; action: (f: FormData) => void; mode?: 'sandbox' | 'manual' | 'demo'; legacy?: boolean }) {
  const formats = FORMATS.filter((f) => !off.includes(f.key));
  const [format, setFormat] = useState<FormatKey>(formats[0]?.key || 'home');
  const [mdl, setMdl] = useState<ModelKey>(legacy ? 'day' : 'cpc');
  const [listing, setListing] = useState(mode === 'manual' ? '' : listings[0]?.id || '');
  const [headline, setHeadline] = useState('');
  const [sub, setSub] = useState('');
  const [cta, setCta] = useState('visit');
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => () => { if (img) URL.revokeObjectURL(img); }, [img]);
  const [days, setDays] = useState(7);
  const [budget, setBudget] = useState(50);
  const rate = prices[format][mdl];
  const est = useMemo(() => estimate(mdl, rate, budget, days), [mdl, rate, budget, days]);
  const l = listings.find((x) => x.id === listing);
  const shownCta = mdl === 'wa' ? 'whatsapp' : mdl === 'lead' ? 'lead' : cta;
  const manual = mode === 'manual';
  const demo = mode === 'demo';
  const submit = manual ? 'Guardar como pendiente' : 'Probar pago con Stripe';
  const f = FORMATS.find((x) => x.key === format)!;

  if (!formats.length) return <p className="sub">Los anuncios no están a la venta ahora mismo.</p>;

  return (
    <form action={action} className="ab-split">
      <div className="form panel">
        <div className="ab-intro"><b>{manual ? "Campaña para un cliente" : "Diseña tu promoción"}</b><span>{manual ? "Se guarda sin publicar ni cobrar." : "Elige un espacio, completa el anuncio y revísalo antes de pagar."}</span></div>
        <input type="hidden" name="format" value={format} />
        <input type="hidden" name="model" value={mdl} />
        <input type="hidden" name="cta" value={shownCta} />

        <div className="ab-steps"><span><i>1</i>¿Dónde quieres salir?</span></div>
        <div className="ab-grid">
          {formats.map((x) => (
            <button type="button" key={x.key} className={`ab-opt${x.key === format ? ' on' : ''}`} onClick={() => setFormat(x.key)} aria-pressed={x.key === format}>
              {x.tag && <span className="ab-tag">{x.tag}</span>}
              <AdMock format={x.key} small headline={x.key === format ? headline || undefined : undefined} />
              <b>{x.name}</b>
              <small>{x.where}</small>
              <span className="ab-price">{usd(prices[x.key].day)} / día</span>
            </button>
          ))}
        </div>

        <div className="ab-steps" style={{ marginTop: 18 }}><span><i>2</i>¿Cómo quieres pagar?</span></div>
        <div className="ab-models">
          {MODELS.filter((m) => !legacy || m.key === 'day').map((m) => (
            <button type="button" key={m.key} className={`ab-opt${m.key === mdl ? ' on' : ''}`} onClick={() => setMdl(m.key)} aria-pressed={m.key === mdl}>
              <span className="ab-ic">{ICON[m.key]}</span>
              <b>{m.name}</b>
              <span className="ab-price">{usd(prices[format][m.key])} {m.unit}</span>
              <small>{m.desc}</small>
            </button>
          ))}
        </div>

        {mdl === 'day' ? (
          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="days">Días: {days}</label>
            <input className="ab-range" id="days" name="days" type="range" min={1} max={60} value={days} onChange={(e) => setDays(Number(e.target.value))} />
            <input type="hidden" name="budget" value={est.amount} />
          </div>
        ) : (
          <div className="row gap-8" style={{ marginTop: 14 }}>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="budget">Presupuesto: {usd(budget)}</label>
              <input className="ab-range" id="budget" name="budget" type="range" min={MIN_BUDGET} max={1000} step={5} value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
            </div>
            <div className="field" style={{ width: 130 }}>
              <label htmlFor="days">Hasta</label>
              <select id="days" name="days" value={days} onChange={(e) => setDays(Number(e.target.value))}>
                <option value={7}>7 días</option>
                <option value={14}>14 días</option>
                <option value={30}>30 días</option>
                <option value={60}>60 días</option>
              </select>
            </div>
          </div>
        )}

        <div className="ab-steps" style={{ marginTop: 18 }}><span><i>3</i>Tu anuncio</span></div>
        <div className="field">
          <label htmlFor="listing_id">Negocio</label>
          <select id="listing_id" name="listing_id" required value={listing} onChange={(e) => setListing(e.target.value)}>
            {manual && <option value="">Escoge el cliente y su negocio</option>}
            {listings.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="headline">Título ({headline.length}/80)</label>
          <input id="headline" name="headline" required maxLength={80} placeholder="2x1 en mofongos todo el weekend" value={headline} onChange={(e) => setHeadline(e.target.value)} />
        </div>
        {format !== 'bar' && (
          <div className="field">
            <label htmlFor="sub">Frase corta (opcional)</label>
            <input id="sub" name="sub" maxLength={120} placeholder="Solo en Bayamón. Válido hasta el domingo." value={sub} onChange={(e) => setSub(e.target.value)} />
          </div>
        )}
        {mdl !== 'wa' && mdl !== 'lead' && (
          <div className="field">
            <label htmlFor="cta_sel">Botón</label>
            <select id="cta_sel" value={cta} onChange={(e) => setCta(e.target.value)}>
              <option value="visit">Ver más (abre tu página en Pichea)</option>
              <option value="whatsapp">WhatsApp (abre tu chat)</option>
              <option value="lead">Pedir información (te deja nombre y teléfono)</option>
            </select>
          </div>
        )}
        {format === 'search' && (
          <div className="field">
            <label htmlFor="keywords">Palabras que buscan tus clientes</label>
            <input id="keywords" name="keywords" maxLength={200} placeholder="mofongo, comida criolla, bayamón" />
          </div>
        )}
        {format !== 'bar' && (
          <div className="field">
            <label htmlFor="imagen">Imagen (recomendado {f.img}; si no subes, usamos la foto de tu negocio)</label>
            <input
              id="imagen"
              name={manual ? "imagen" : undefined}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              onChange={(e) => {
                const file = e.target.files?.[0];
                setImg(file ? URL.createObjectURL(file) : null);
              }}
            />
          </div>
        )}
        <button className="cta grad" type="submit" disabled={demo || (!manual && !stripe) || !listing} style={{ minHeight: 50, fontSize: 16 }}>
          {demo ? "Solo vista previa" : submit}{!manual && !demo ? <> · {usd(est.amount)}</> : null}
        </button>
        <p className="sub" style={{ fontSize: 12 }}>
          {manual ? 'Requiere aprobación independiente para salir. No se envía ningún cobro.' : demo ? 'Este ejemplo no se guarda y no permite pagos.' : stripe ? 'Modo de prueba. Usa una tarjeta de prueba. No se crea ni publica una campaña.' : 'El pago de prueba no está disponible aquí. No se hará ningún cargo.'}
        </p>
      </div>

      <div className="ab-preview">
        <AdMock format={format} headline={headline || undefined} sub={sub || undefined} image={format === 'bar' ? null : img || l?.photo || null} name={l?.name} cta={shownCta} />
        <div className="ab-sum">
          <span>{f.name}</span>
          <b>{usd(est.amount)}</b>
          <span>{est.label}</span>
          {mdl !== 'day' && <span>Estimado, no es una garantía de resultados.</span>}
          <span>
            {usd(rate)} {MODELS.find((m) => m.key === mdl)?.unit} · botón {CTA_LABEL[shownCta]}
          </span>
        </div>
      </div>
    </form>
  );
}
