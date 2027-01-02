import css from './card.module.css';

export default function CardFinish({ hologram, onChange }: { hologram?: boolean; onChange: (on: boolean) => void }) {
  return <div className={css.finish} role="group" aria-label="Acabado de la tarjeta">
    <button type="button" aria-pressed={!hologram} onClick={() => onChange(false)}>Normal</button>
    <button type="button" aria-pressed={!!hologram} onClick={() => onChange(true)}>Holograma</button>
  </div>;
}
