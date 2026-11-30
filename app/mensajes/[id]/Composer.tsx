'use client';

import { useEffect, useRef } from 'react';

export default function Composer({ id, action }: { id: string; action: (f: FormData) => Promise<void> }) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    document.getElementById('end')?.scrollIntoView();
  });
  return (
    <form
      ref={ref}
      className="composer"
      action={async (f) => {
        ref.current?.reset();
        await action(f);
      }}
    >
      <input type="hidden" name="conversation_id" value={id} />
      <input name="body" placeholder="Escribe un mensaje…" autoComplete="off" maxLength={2000} required aria-label="Mensaje" />
      <button className="btn-s red" type="submit" style={{ height: 46, borderRadius: 14, padding: '0 16px' }}>
        Enviar
      </button>
    </form>
  );
}
