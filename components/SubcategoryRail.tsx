'use client';

import Link from 'next/link';
import { useRef } from 'react';
import Icon from './Icon';
import styles from './subcategory-rail.module.css';

type Item = { slug:string; label:string; icon:string; count:number; href:string };

export default function SubcategoryRail({ items, selected }: { items:Item[]; selected?:string }) {
  const rail = useRef<HTMLUListElement>(null);
  function step(dir: number) {
    const node = rail.current;
    if (!node) return;
    node.scrollBy({ left: dir*Math.max(120, node.clientWidth-100), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  return <nav className={styles.shell} aria-label="Subcategorías">
    <div className={styles.header}>
      <h2>Explora por tipo</h2>
      <div className={styles.controls}>
        <button type="button" aria-label="Desplazar subcategorías a la izquierda" onClick={()=>step(-1)}><Icon name="back" size={17}/></button>
        <button type="button" aria-label="Desplazar subcategorías a la derecha" onClick={()=>step(1)}><Icon name="chevron" size={17}/></button>
      </div>
    </div>
    <ul className={styles.rail} ref={rail}>
      {items.map(item => {
        const active=(selected || '') === item.slug;
        return <li key={item.slug}>
          <Link prefetch={false} scroll={false} aria-current={active ? 'true' : undefined} href={item.href} className={styles.tile} data-empty={!item.count && item.slug ? 'true' : 'false'}>
            <span className={styles.icon} aria-hidden="true">{item.icon}</span>
            <strong>{item.label}</strong>
            <small>{item.count ? item.count : 'Sin fichas'}</small>
          </Link>
        </li>;
      })}
    </ul>
  </nav>;
}
