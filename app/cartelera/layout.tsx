import type { ReactNode } from 'react';
import './cartelera.css';

export default function CarteleraLayout({ children }: { children: ReactNode }) {
  return <div className="ce-shell">{children}</div>;
}
