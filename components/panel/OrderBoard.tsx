'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { moveOrder } from '@/app/actions/pro';
import Kanban, { type KCard } from './Kanban';

const FLOW = ['pending', 'confirmed', 'ready', 'delivered'];
const STAGES: [string, string][] = [['pending', 'Pendiente'], ['confirmed', 'Confirmado'], ['ready', 'Listo'], ['delivered', 'Entregado']];
const SAYS: Record<string, string> = { confirmed: 'confirmado', ready: 'listo', delivered: 'entregado' };

/** Tablero de pedidos. Solo va hacia adelante, porque cada cambio le avisa al cliente y ese aviso no se puede recoger. */
export default function OrderBoard({ cards }: { cards: (KCard & { paid: boolean; notifies: boolean })[] }) {
  const router = useRouter();
  // Los pedidos nuevos salen solos mientras el tablero está abierto.
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') router.refresh(); }, 45000);
    return () => window.clearInterval(t);
  }, [router]);
  const of = (c: KCard) => cards.find((x) => x.id === c.id);
  return (
    <Kanban
      stages={STAGES}
      cards={cards}
      what="un pedido"
      empty="Sin pedidos aquí."
      undo={false}
      allow={(from, to) => FLOW.indexOf(to) > FLOW.indexOf(from)}
      ask={(c, to) => to === 'delivered' ? { title: `¿Entregaste el pedido de ${c.name}?`, text: `${of(c)?.paid ? 'Queda como entregado' : 'Queda como entregado y pagado'}${of(c)?.notifies ? ', y el cliente recibe un aviso' : ''}. No se puede deshacer desde el tablero.`, ok: 'Sí, entregado' } : null}
      done={(c, to) => `Pedido de ${c.name} ${SAYS[to]}.${of(c)?.notifies ? ' Le avisamos al cliente.' : ''}`}
      save={(c, to) => moveOrder(c.id, to)}
    />
  );
}
