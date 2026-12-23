import { money } from '@/lib/auth';
import type { AutoPriceComparison } from '@/lib/auto-price-comparison';
import styles from './auto-asking-price.module.css';

export function AutoAskingPriceBadge() {
  return <span className={styles.badge}>Por debajo de anuncios similares</span>;
}

export default function AutoAskingPrice({ result }: { result: AutoPriceComparison }) {
  return (
    <details className={styles.explanation}>
      <summary><AutoAskingPriceBadge /><span>Cómo se calculó</span></summary>
      <p>El precio de este anuncio es al menos <strong>{result.belowPercent}% menor</strong> que el precio mediano de <strong>{money(result.median)}</strong> en la muestra.</p>
      <p>Se compararon {result.count} anuncios activos de vendedores distintos en Pichea, publicados en los últimos {result.days} días. Coinciden marca, modelo, versión, año y condición declarada, con millaje parecido.</p>
      <p>Son precios anunciados, no ventas cerradas ni una tasación. Pichea no inspeccionó el vehículo; confirma su historial y condición antes de pagar.</p>
    </details>
  );
}
