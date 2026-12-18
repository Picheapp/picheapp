import type { ReactNode } from 'react';

export default function CarteleraLayout({ children }: { children: ReactNode }) {
  return <div className="ce-shell">{children}</div>;
}
