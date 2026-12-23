import TopBar from '@/components/TopBar';
import { Notice } from '@/components/Dash';
import { requireSession } from '@/lib/auth';
import { CLASSIFIED_CATS } from '@/lib/market';
import { createClassified } from '@/app/actions/more';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nuevo anuncio — Pichea' };

export default async function NuevoAnuncio({ searchParams }: { searchParams: Promise<{ error?: string; cat?: string }> }) {
  const { error, cat } = await searchParams;
  const se = await requireSession('/vender/nuevo');
  return (
    <>
      <TopBar title="Nuevo anuncio" back="/vender" />
      {error && <Notice kind="err">Revisa el título del anuncio.</Notice>}
      <section className="section" style={{ paddingBottom: 28 }}>
        <form action={createClassified} className="form">
          <div className="field">
            <label htmlFor="title">¿Qué vendes?</label>
            <input id="title" name="title" required maxLength={120} placeholder="Ej: Toyota Corolla 2019, iPhone 15, casa en Bayamón" />
          </div>
          <div className="row gap-8">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="category">Categoría</label>
              <select id="category" name="category" defaultValue={CLASSIFIED_CATS.some((c) => c.slug === cat) ? cat : 'articulos'}>
                {CLASSIFIED_CATS.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ width: 130 }}>
              <label htmlFor="price">Precio ($)</label>
              <input id="price" name="price" inputMode="decimal" placeholder="0" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="town">Pueblo</label>
            <input id="town" name="town" maxLength={80} placeholder="Bayamón" />
          </div>
          <div className="field">
            <label htmlFor="description">Descripción</label>
            <textarea id="description" name="description" rows={5} maxLength={3000} placeholder="Incluye condición y detalles. Para autos: Marca: Toyota y Año: 2019 (una línea por dato). Para propiedades: Cuartos: 3." />
          </div>
          <div className="field">
            <label htmlFor="foto">Foto (opcional, máx. 4 MB)</label>
            <input id="foto" name="foto" type="file" accept="image/*" />
          </div>
          <div className="field">
            <label htmlFor="phone">Teléfono (opcional)</label>
            <input id="phone" name="phone" type="tel" maxLength={30} defaultValue={se.profile.phone || ''} />
          </div>
          <button className="cta" type="submit" style={{ height: 52, fontSize: 16 }}>
            Publicar anuncio
          </button>
          <p className="sub" style={{ textAlign: 'center' }}>Revisamos cada anuncio para evitar estafas.</p>
        </form>
      </section>
    </>
  );
}
