import { feat } from '@/lib/features';
import './pichea.css';
import Link from 'next/link';
import type { DbListing as Listing } from '@/lib/db';
import { categories, categoryPhoto } from '@/lib/data';
import Icon from './Icon';
import CatIcon from './CatIcon';
import OpenBadge from './OpenBadge';
import { weekOf } from '@/lib/hours';
import type { Rating } from '@/lib/db';

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((w) => /[A-Za-zÁÉÍÓÚÑ]/.test(w[0] || ''))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export function listingImage(l: Listing) {
  return l.photo_url || categoryPhoto(l.category) || null;
}

function Media({ l, className }: { l: Listing; className: string }) {
  const img = listingImage(l);
  const cat = categories.find((c) => c.slug === l.category);
  return (
    <div className={className} style={{ background: cat?.bg || l.bg }}>
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" loading="lazy" className="cover" />
      ) : (
        <span style={{ color: cat?.fg || '#2b2b2b', display: 'flex' }}>
          <CatIcon name={cat?.icon || 'grid'} size={className === 'thumb' ? 30 : 44} />
        </span>
      )}
      {cat && img && (
        <span className="cat-badge" style={{ color: cat.fg }}>
          <CatIcon name={cat.icon} size={14} />
        </span>
      )}
    </div>
  );
}

function Status({ l }: { l: Listing }) {
  if (l.verified) {
    return (
      <span className="meta verified">
        <VBadge /> Verificado
      </span>
    );
  }
  return null;
}

function FeatureIcons({ l }: { l: Listing }) {
  const f = ((l as Listing & { features?: string[] }).features || []).map(feat).filter((x) => x).slice(0, 5);
  if (!f.length) return null;
  return (
    <span style={{ display: 'flex', gap: 4, fontSize: 13 }} aria-label={f.map((x) => x!.label).join(', ')}>
      {f.map((x) => (
        <span key={x!.slug} title={x!.label}>
          {x!.icon}
        </span>
      ))}
    </span>
  );
}

export function ListingCard({ l, wide = true }: { l: Listing; wide?: boolean }) {
  return (
    <Link href={`/negocio/${l.id}`} className={`card${wide ? ' w' : ''}`}>
      <div style={{ position: 'relative' }}>
        <Media l={l} className="ph" />
        {l.plan && l.plan !== 'free' ? <span className="badge">⭐ Destacado</span> : null}
      </div>
      <div className="body">
        <span className="kind">{l.type}</span>
        <span className="name">
          {l.name}
          {l.verified ? <VBadge /> : null}
        </span>
        <span className="meta">
          <Icon name="pin" size={12} /> {l.town}
        </span>
        <FeatureIcons l={l} />
        <Status l={l} />
      </div>
    </Link>
  );
}

/** Estrellas y número de reseñas: "★ 4.6 (12)". */
export function Stars({ r }: { r?: Rating }) {
  if (!r || !r.count) return null;
  return (
    <span className="stars-s" aria-label={`${r.avg} de 5 estrellas, ${r.count} reseñas`}>
      ★ <b>{r.avg.toFixed(1)}</b> <span>({r.count})</span>
    </span>
  );
}

export function ListingRow({ l, rating, km }: { l: Listing; rating?: Rating; km?: number | null }) {
  const week = weekOf(l);
  return (
    <Link href={`/negocio/${l.id}`} className="lrow">
      <Media l={l} className="thumb" />
      <div className="body">
        <span className="name">
          {l.name}
          {l.verified ? <VBadge /> : null}
        </span>
        <span className="meta">
          {l.type} · {l.town}
          {km != null ? ` · ${km < 10 ? km.toFixed(1) : Math.round(km)} km` : ''}
        </span>
        {(rating?.count || week) ? (
          <span className="meta row-facts">
            <Stars r={rating} />
            <OpenBadge week={week} />
          </span>
        ) : (
          <span className="meta">
            <Icon name="pin" size={12} />
            {l.address || l.town}
          </span>
        )}

        <FeatureIcons l={l} />
      </div>
      <span className="lrow-go" aria-hidden="true">
        <Icon name="chevron" size={18} />
      </span>
    </Link>
  );
}

/** Sello azul de negocio verificado, junto al nombre. */
export function VBadge() {
  return (
    <span className="vbadge" title="Verificado por Pichea" aria-label="Verificado por Pichea">
      <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 1.5l2.6 1.9 3.2-.2 1 3.1 2.6 1.9-1 3.1 1 3.1-2.6 1.9-1 3.1-3.2-.2L12 22.5l-2.6-1.9-3.2.2-1-3.1-2.6-1.9 1-3.1-1-3.1 2.6-1.9 1-3.1 3.2.2z"
        />
        <path d="M7.6 12.3l3 3 5.8-6.1" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export { initials };
