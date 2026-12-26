/**
 * fetch con límite de tiempo para Supabase.
 * Si la base de datos se cae o se pone lenta, la página falla rápido en vez de quedarse
 * esperando hasta 300 s (eso tumbó el sitio y gastó el cómputo de Vercel el 23 de diciembre).
 */
export function timedFetch(ms: number): typeof fetch {
  return (input, init) => {
    const limit = AbortSignal.timeout(ms);
    const signal = init?.signal ? AbortSignal.any([init.signal, limit]) : limit;
    return fetch(input, { ...init, signal });
  };
}

/** Lecturas públicas (directorio, fichas, reseñas). */
export const PUBLIC_READ_MS = 8000;
/** Sesión y escrituras del usuario. */
export const USER_MS = 12000;
/** Servidor con llave de servicio (crons, admin). */
export const ADMIN_MS = 25000;
