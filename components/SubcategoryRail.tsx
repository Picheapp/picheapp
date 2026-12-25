'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import styles from './subcategory-rail.module.css';

type Item = { slug:string; label:string; icon:string; count:number; href:string };

export default function SubcategoryRail({ items, selected }: { items:Item[]; selected?:string }) {
  const rail = useRef<HTMLUListElement>(null);
  const [position,setPosition] = useState({ left:false,right:false });
  const measure = useCallback(() => {
    const node=rail.current;
    if (!node) return;
    const left=node.scrollLeft>2;
    const right=node.scrollWidth-node.clientWidth-node.scrollLeft>2;
    setPosition(previous=>previous.left===left && previous.right===right ? previous : {left,right});
  },[]);
  useEffect(()=>{
    const node=rail.current;
    if (!node) return;
    const selectedTile=node.querySelector<HTMLElement>('[aria-current="true"]');
    if (selectedTile) {
      const bounds=node.getBoundingClientRect();
      const tile=selectedTile.getBoundingClientRect();
      if (tile.right>bounds.right) node.scrollLeft+=tile.right-bounds.right+7;
      if (tile.left<bounds.left) node.scrollLeft-=bounds.left-tile.left+7;
    }
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(node);
    return ()=>observer.disconnect();
  },[selected,items.length,measure]);
  function step(dir: number) {
    const node = rail.current;
    if (!node) return;
    node.scrollBy({ left: dir*Math.max(120, node.clientWidth-100), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  return <nav className={styles.shell} aria-label="Subcategorías">
    <div className={styles.header}>
      <h2>Explora por tipo</h2>
      <div className={styles.controls} data-overflow={position.left || position.right}>
        <button type="button" aria-label="Desplazar subcategorías a la izquierda" disabled={!position.left} onClick={()=>step(-1)}><Icon name="back" size={17}/></button>
        <button type="button" aria-label="Desplazar subcategorías a la derecha" disabled={!position.right} onClick={()=>step(1)}><Icon name="chevron" size={17}/></button>
      </div>
    </div>
    <ul className={styles.rail} ref={rail} onScroll={measure}>
      {items.map(item => {
        const active=(selected || '') === item.slug;
        return <li key={item.slug}>
          <Link prefetch={false} scroll={false} aria-current={active ? 'true' : undefined} href={item.href} aria-label={!item.count && item.slug ? `${item.label}, sin fichas` : undefined} className={styles.tile} data-empty={!item.count && item.slug ? 'true' : 'false'}>
            <span className={styles.icon} aria-hidden="true">{item.icon}</span>
            <strong>{item.label}</strong>
          </Link>
        </li>;
      })}
    </ul>
  </nav>;
}
