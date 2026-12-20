import Link from 'next/link';
import { ActBtn, Chip } from '@/components/Dash';
import { fdate } from '@/lib/auth';
import { adminListing } from '@/app/actions/more';

export type AdminBusinessListing = { id: string; name: string; type: string; town: string; address: string; phone: string | null; whatsapp: string | null; website: string | null; about: string; status: string; featured: boolean; verified: boolean; claimed: boolean; photo_url: string | null; bg: string; plan: string; plan_until: string | null; views: number; created_at: string };

export default function AdminBusinessCard({ l }: { l: AdminBusinessListing }) {
  const cleanPhone = (value: string) => value.split('').filter((char) => char >= '0' && char <= '9').join('');
  const whatsappDigits = cleanPhone(l.whatsapp || l.phone || '');
  const whatsapp = whatsappDigits.length === 10 ? `1${whatsappDigits}` : whatsappDigits;
  const website = l.website ? (l.website.startsWith('http://') || l.website.startsWith('https://') ? l.website : `https://${l.website}`) : null;
  const isPublic = l.status === 'approved';
  return (
    <article className="drow admin-business-card">
      <div className="admin-business-preview">
        {isPublic ? (
          <Link href={`/negocio/${l.id}`} target="_blank" rel="noreferrer" className="admin-business-photo" style={{ backgroundImage: l.photo_url ? `url("${l.photo_url}")` : undefined, backgroundColor: l.bg }} aria-label={`Abrir ficha pública de ${l.name}`}>
            {!l.photo_url && <span className="admin-business-initials">{l.name.slice(0, 1).toUpperCase()}</span>}
            <span className="admin-photo-hint">Abrir ficha ↗</span>
          </Link>
        ) : (
          <div className="admin-business-photo" style={{ backgroundImage: l.photo_url ? `url("${l.photo_url}")` : undefined, backgroundColor: l.bg }} aria-label={`Vista previa de ${l.name}`}>
            {!l.photo_url && <span className="admin-business-initials">{l.name.slice(0, 1).toUpperCase()}</span>}
            <span className="admin-photo-hint">Aún no publicado</span>
          </div>
        )}
        <div className="admin-business-main">
          <div className="admin-business-heading">
            <div className="admin-business-title">
              {isPublic ? <Link href={`/negocio/${l.id}`} target="_blank" rel="noreferrer" className="t">{l.name}</Link> : <span className="t">{l.name}</span>}
              <div className="admin-business-badges">
                <Chip status={l.status} />
                {l.verified && <span className="admin-tag verified">Verificado</span>}
                {l.featured && <span className="admin-tag featured">Destacado</span>}
                {!l.claimed && <span className="admin-tag">Sin reclamar</span>}
              </div>
            </div>
            <span className="admin-business-views"><b>{Number(l.views || 0).toLocaleString('es-PR')}</b><small>vistas</small></span>
          </div>
          <p className="admin-business-meta"><b>{l.type || 'Negocio'}</b>{l.town ? ` · ${l.town}` : ''}</p>
          {l.address && <p className="admin-business-address">{l.address}</p>}
          {l.about && <p className="admin-business-about">{l.about}</p>}
          <div className="admin-business-contact">
            {l.phone && <a className="admin-contact-pill" href={`tel:${cleanPhone(l.phone)}`}>Llamar <span>{l.phone}</span></a>}
            {whatsapp && <a className="admin-contact-pill" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp ↗</a>}
            {website && <a className="admin-contact-pill" href={website} target="_blank" rel="noreferrer">Web ↗</a>}
            <span className="admin-business-date">Añadido {fdate(l.created_at)}</span>
          </div>
        </div>
      </div>
      <div className="acts admin-quick-actions" aria-label={`Acciones para ${l.name}`}>
        {isPublic && <Link href={`/negocio/${l.id}`} target="_blank" rel="noreferrer" className="btn-s ghost">Ficha pública ↗</Link>}
        <Link href={`/panel/editar/${l.id}`} className="btn-s ghost">Editar ficha</Link>
        {l.status === 'pending' ? <>
          <ActBtn action={adminListing} fields={{ id: l.id, action: 'approve' }} label="Aprobar" kind="green" />
          <ActBtn action={adminListing} fields={{ id: l.id, action: 'reject' }} label="Rechazar" kind="ghost" />
          <ActBtn action={adminListing} fields={{ id: l.id, action: 'verify', value: String(!l.verified) }} label={l.verified ? 'Quitar verificación' : 'Verificar'} kind={l.verified ? 'ghost' : 'green'} />
        </> : <>
          {(l.featured || (['pro', 'premium'].includes(l.plan) && !!l.plan_until && new Date(l.plan_until).getTime() > Date.now())) && <ActBtn action={adminListing} fields={{ id: l.id, action: 'feature', value: String(!l.featured) }} label={l.featured ? 'Quitar destacado' : 'Destacar'} kind={l.featured ? 'ghost' : ''} />}
          <ActBtn action={adminListing} fields={{ id: l.id, action: 'verify', value: String(!l.verified) }} label={l.verified ? 'Quitar verificación' : 'Verificar'} kind={l.verified ? 'ghost' : 'green'} />
        </>}
      </div>
      <details className="admin-business-expand">
        <summary>Vista previa de la ficha</summary>
        <div className="admin-expanded-preview">
          <div className="admin-expanded-cover" style={{ backgroundImage: l.photo_url ? `url("${l.photo_url}")` : undefined, backgroundColor: l.bg }}>
            {!l.photo_url && <span>{l.name.slice(0, 1).toUpperCase()}</span>}
            <span className="admin-expanded-status"><Chip status={l.status} /></span>
          </div>
          <div className="admin-expanded-body">
            <p className="admin-expanded-kicker">{l.type || 'Negocio'}{l.town ? ` · ${l.town}` : ''}</p>
            <h3>{l.name}</h3>
            {l.address && <p className="admin-expanded-address">{l.address}</p>}
            <p className="admin-expanded-description">{l.about || 'Este negocio todavía no tiene una descripción.'}</p>
            <div className="admin-expanded-links">
              {l.phone && <a href={`tel:${cleanPhone(l.phone)}`}>Llamar</a>}
              {whatsapp && <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp ↗</a>}
              {website && <a href={website} target="_blank" rel="noreferrer">Sitio web ↗</a>}
              {!l.phone && !whatsapp && !website && <span>Sin datos de contacto</span>}
            </div>
          </div>
        </div>
      </details>
    </article>
  );
}
