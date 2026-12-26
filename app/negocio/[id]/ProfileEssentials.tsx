import Icon from '@/components/Icon';
import { weekLines, type Week } from '@/lib/hours';
import type { listingMap } from '@/lib/business-profile';
import styles from './profile.module.css';

export function WhatsAppMark({ size = 20 }: { size?: number }) {
  return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.198-.347.223-.644.074-.297-.149-1.255-.463-2.39-1.475-.883-.788-1.48-1.76-1.653-2.058-.174-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.297-.496.1-.198.05-.372-.025-.52-.074-.149-.669-1.611-.916-2.206-.242-.579-.487-.5-.669-.51-.173-.007-.371-.009-.57-.009-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.073.149.198 2.096 3.2 5.076 4.487.709.306 1.262.489 1.693.626.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.29.173-1.414-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.86 9.86 0 0 1-5.026-1.376l-.36-.214-3.735.98.997-3.64-.235-.373a9.87 9.87 0 0 1-1.51-5.253C2.18 6.465 6.608 2.035 12.05 2.035a9.82 9.82 0 0 1 6.981 2.897 9.826 9.826 0 0 1 2.889 6.988c-.002 5.44-4.43 9.865-9.869 9.865M20.456 3.51A11.815 11.815 0 0 0 12.051 0C5.495 0 .16 5.335.157 11.892c-.001 2.095.547 4.14 1.588 5.946L.058 24l6.305-1.654a11.88 11.88 0 0 0 5.683 1.447h.005c6.555 0 11.89-5.335 11.893-11.894a11.82 11.82 0 0 0-3.488-8.389Z"/></svg>;
}

export default function ProfileEssentials({ name, town, address, week, hours, map }: {
  name: string; town: string; address: string; week: Week | null; hours: string | null;
  map: ReturnType<typeof listingMap>;
}) {
  if (!map && !week && !hours) return null;
  return (
    <div className={styles.details}>
      {(week || hours) && (
        <section id="horario" className={`${styles.block} ${styles.hours}`} aria-labelledby="listing-hours">
          <div className={styles.blockHead}>
            <span className={styles.blockIcon} aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>
            <div><h2 id="listing-hours">Horario</h2><p>{week ? 'Hora de Puerto Rico' : 'Publicado por el negocio'}</p></div>
          </div>
          {week ? <dl className={styles.schedule}>{weekLines(week).map(d => (
            <div key={d.day} className={d.today ? styles.today : undefined}>
              <dt>{d.day}{d.today ? <small>Hoy</small> : null}</dt><dd>{d.text}</dd>
            </div>
          ))}</dl> : <p className={styles.rawHours}>{hours}</p>}
        </section>
      )}
      {map && (
        <section id="ubicacion" className={`${styles.block} ${styles.location}`} aria-labelledby="listing-location">
          <div className={styles.blockHead}>
            <span className={styles.blockIcon}><Icon name="pin" size={22} /></span>
            <div><h2 id="listing-location">Ubicación</h2><p>{address || town}</p></div>
          </div>
          {map.approximate && <p className={styles.mapNote}>{map.embed ? 'Mapa aproximado del área. No marca el local.' : 'Este negocio no tiene un punto confirmado en el mapa.'}</p>}
          {map.embed && <iframe src={map.embed} title={map.approximate ? `Mapa aproximado del área de ${name}` : `Mapa de ${name}`} className={styles.map} loading="lazy" referrerPolicy="no-referrer" />}
          <a className={styles.mapButton} href={map.directions} target="_blank" rel="noopener noreferrer">
            <Icon name="route" size={19} /> {map.approximate ? 'Buscar en Google Maps' : 'Cómo llegar'}
          </a>
        </section>
      )}
    </div>
  );
}
