import AdMock from '@/components/AdMock';
import { T } from '@/components/I18n';
import { FORMATS, type FormatKey } from '@/lib/adFormats';
import styles from './format-gallery.module.css';

const names: Record<FormatKey, { es: string; en: string }> = {
  hero: { es: 'Carrusel grande de Inicio', en: 'Home hero carousel' },
  full: { es: 'Pantalla completa', en: 'Full screen' },
  page: { es: 'Banner de sección', en: 'Section banner' },
  home: { es: 'Tarjeta en Inicio', en: 'Home card' },
  bar: { es: 'Franja superior', en: 'Top strip' },
  search: { es: 'Arriba en resultados', en: 'Top of search results' },
  listing: { es: 'En perfiles de negocios', en: 'On business profiles' },
};

export default function FormatGallery() {
  return (
    <section id="formatos" className={styles.gallery} aria-labelledby="ads-format-gallery-heading">
      <div className={styles.header}>
        <h2 id="ads-format-gallery-heading"><T es="Muestras de formatos" en="Ad format examples"/></h2>
        <p><T es="Así se ven las distintas ubicaciones. Arriba puedes simular una reserva en Búsqueda o Categoría." en="See how different placements look. Use the builder above to simulate a Search or Category booking."/></p>
        <p className={styles.hint}><T es="Desliza para ver todas las muestras." en="Swipe to see all examples."/></p>
      </div>
      <ul role="list" tabIndex={0} aria-labelledby="ads-format-gallery-heading" className={styles.rail}>
        {FORMATS.map(format => (
          <li key={format.key} className={styles.item} data-format={format.key}>
            <figure className={styles.figure}>
              <div className={styles.mock} aria-hidden="true">
                <AdMock format={format.key} headline="El sabor de Puerto Rico" sub="El Mofongo Sabroso" name="El Mofongo Sabroso" cta="visit" />
              </div>
              <figcaption><strong><T {...names[format.key]} /></strong></figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
