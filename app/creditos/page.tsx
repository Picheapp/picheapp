import '@/components/pichea.css';
import TopBar from '@/components/TopBar';
import realData from '@/lib/real-listings.json';
import { commonsPage } from '@/lib/data';

export const metadata = { title: 'Créditos de fotos — Pichea' };

const EXTRA = [
  'The_Colors_of_Old_San_Juan_(28488284470).jpg',
  'Flamenco_Beach,_Culebra_Island,_Puerto_Rico.jpg',
  'Mofongo_puertoriqueño.jpg',
  'Cueva_Ventana_y_Río_Grande_de_Arecibo_en_Puerto_Rico.jpg',
  'El_Yunque_Rainforest_08.jpg',
  'Calle_Fortaleza_with_umbrellas_in_Old_San_Juan,_Puerto_Rico.jpg',
  'Colourful_colonial-era_houses_and_cobblestone_streets_-_Old_San_Juan_2021-08-08_17-16-48_1.jpg',
  'Ferry_trip_from_Fajardo_to_Vieques,_Puerto_Rico.jpg',
  'Luquillo_Beach,_Luquillo,_Puerto_Rico.jpg',
  'Parque_de_Bombas_-_Ponce_Puerto_Rico.jpg',
  'Plaza_Las_Américas_(01).jpg',
];

export default function Creditos() {
  const files = Array.from(
    new Set([...EXTRA, ...(realData as { photo: string | null }[]).map((r) => r.photo).filter((p): p is string => Boolean(p))]),
  );
  return (
    <>
      <TopBar title="Créditos de fotos" back="/perfil" />
      <section className="section" style={{ paddingBottom: 24 }}>
        <div className="panel">
          <p>
            Las fotos de muestra vienen de Wikimedia Commons, con licencias libres (Creative Commons o dominio público).
            Toca cada una para ver su autor y licencia. Cuando un negocio reclama su perfil, usa sus propias fotos.
          </p>
        </div>
        <div className="panel" style={{ gap: 6 }}>
          {files.map((f) => (
            <a key={f} href={commonsPage(f)} target="_blank" rel="noopener" className="credit" style={{ wordBreak: 'break-word' }}>
              {f.replace(/_/g, ' ')}
            </a>
          ))}
        </div>
      </section>
    </>
  );
}
