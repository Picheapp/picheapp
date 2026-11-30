# Pichea App 2.0

El directorio y marketplace de Puerto Rico. Next.js 15 + React 19 + TypeScript.

- Diseño de **app** en todas las pantallas: en el teléfono ocupa toda la pantalla; en computadora se ve la misma app centrada.
- Instalable como app (PWA): manifest + íconos en `/pwa-icon/[size]`.
- Datos de ejemplo en `lib/data.ts` (luego: PostgreSQL + Prisma).
- Número de WhatsApp de "Publicar" en `lib/config.ts`.

## Pantallas
`/` Inicio · `/explorar` Categorías · `/explorar/[slug]` Lista · `/negocio/[id]` Perfil + reserva · `/buscar` · `/market` · `/publicar` · `/perfil`

## Correr local
```
npm install
npm run dev
```
