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

## Builds y migraciones

`npm run build` compila Next.js sin ejecutar migraciones. Las páginas y recursos
que consultan Supabase se renderizan al recibir una petición, no al compilar.
Si Preview todavía apunta a Supabase de producción, no lo uses para pruebas,
especialmente pagos, usuarios o escrituras. Configura primero variables de
Supabase de un proyecto aislado de staging (URL y claves anónima y de servidor),
sin datos de clientes ni claves `live` de Stripe. No cambies las variables de
producción al separar Preview.

Las migraciones son operaciones manuales que también incluyen carga de datos.
Revisa el SQL y la carga, y haz una copia verificable antes de cualquier
ejecución. Usa una terminal controlada fuera de Vercel/CI y carga por un gestor
de secretos los identificadores `PICHEA_MIGRATION_STAGING_PROJECT_REF` y
`PICHEA_MIGRATION_PRODUCTION_PROJECT_REF`. Deben ser proyectos distintos.
Usa una conexión directa `db.<project-ref>.supabase.co:5432/postgres`; la
herramienta rechaza hosts y ambientes que no coincidan.

1. Carga solo `PICHEA_MIGRATION_STAGING_DATABASE_URL` y ejecuta
   `npm run db:migrate -- staging`. Verifica esquema, permisos, rutas y los
   flujos de pago en el entorno aislado.
2. Si se necesita cambiar producción, revisa primero el resultado en staging,
   el respaldo y el plan de recuperación. Solo con aprobación explícita, carga
   `PICHEA_MIGRATION_PRODUCTION_DATABASE_URL` en la terminal controlada y ejecuta
   `npm run db:migrate -- production --confirm-production`. No pongas las URLs
   de migración en Vercel, el repositorio ni el historial de comandos.
3. Si falla la migración, inspecciona cambios parciales antes de reintentar.
   No normalices errores de build reanudando migraciones automáticas.
