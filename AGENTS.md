# Pichea — guía para agentes (Codex, Claude Code, etc.)

Pichea es el directorio y marketplace de Puerto Rico: negocios, servicios, eventos, alquileres, Market y clasificados.
Está en vivo en https://picheapp.com. Todo el texto que ve la gente va en **español de Puerto Rico**.

## Cómo está hecho
- **Web:** Next.js 15 (App Router), React 19 y TypeScript. Sin Tailwind: los estilos están en `app/globals.css` y `components/*.css`.
- **Datos:** Supabase (Postgres, Auth y Storage). Lectura pública en `lib/db.ts` y escrituras con server actions en `app/actions/*.ts`.
- **Base de datos:** `scripts/migrate.mjs` se ejecuta explícitamente fuera del build. Usa primero una base aislada. Nunca ejecutes migraciones contra producción desde Wrangler, Vercel o CI.
- **App móvil:** `mobile/` tiene un proyecto Capacitor 9 que abre https://picheapp.com dentro de la app. Lo que cambies en la web sale en la app sin subir otra versión.

## Comandos
```
npm install
npm run dev        # http://localhost:3000 (sin variables de Supabase usa datos de ejemplo de lib/data.ts)
npx next build     # revisa tipos y build sin correr la migración
```
Antes de dar algo por terminado, `npx next build` tiene que pasar.

## Ramas y publicación
- La producción pública sigue en el proyecto Vercel `pichea-app`. No cambies sus rutas, variables, base de datos ni dominio para pruebas.
- Para la beta de Cloudflare Workers, sigue `CLOUDFLARE-BETA.md`. Usa `npm run cf:build`, `npm run cf:check` y `npm run cf:deploy` desde Codex o Claude Code. El último publica solo `pichea-beta`; no es un cambio de DNS.
- `main` es la versión vieja. No la uses de base.

## Dónde está cada cosa
| Qué | Dónde |
|---|---|
| Inicio | `app/page.tsx` (encabezado negro, ubicación con `components/LocationChip.tsx` y banner con `components/HeroSlider.tsx`) |
| Buscar y filtros | `app/buscar`, `lib/filters.ts` y `components/Results.tsx` |
| Mapa | `app/mapa`, `components/ResultsMap.tsx` y `lib/towns.ts` (centros de pueblos) |
| Perfil del negocio | `app/negocio/[id]` |
| Añadir negocio | `app/publicar/ListingForm.tsx` (sube las fotos y los videos directo a Supabase Storage) y `createListing` en `app/actions/index.ts` |
| Paneles | `/panel` (negocio), `/perfil`, `/vender`, `/admin` y `/sistema`. El menú es `DTabs` en `components/Dash.tsx` |
| Categorías | `lib/data.ts` (`categories`) |
| Estilos más nuevos | `components/v5.css`, que se carga último y gana sobre los demás |
| App iPhone y Android | `mobile/` (ver `mobile/LEEME-SUBIR-A-LAS-TIENDAS.md`) |

## Reglas del producto
- **Fotos:** en el inicio solo salen negocios con foto propia. No uses fotos genéricas por categoría. Si la misma foto sale en negocios distintos, `lib/db.ts` la quita (`repeatedPhotos`). En la búsqueda salen todos los negocios, primero los que tienen foto.
- **Mapa:** usa `lat` y `lng` reales. Si no hay, usa el centro del pueblo y márcalo como "aproximado". Nunca muevas puntos al azar.
- **Marca:** rojo `#F52235`, negro `#000`, letra Inter. El encabezado del inicio y de los paneles es negro.
- **Google Places:** solo dentro del tope gratis (`lib/importer/google.ts`). No guardes datos de Google fuera del `place_id`.

## Secretos
Las claves están en las variables de Vercel (Supabase, Stripe, Resend, Google, etc.). **Nunca** las pongas en el código ni las subas a git. Tampoco la llave de firma de Android (`*.jks`, `keystore.properties`).

## Apps de las tiendas
- **Android:** GitHub Actions → "App Android (Google Play)". Saca el `.aab` firmado. Necesita los secretos `ANDROID_KEYSTORE_BASE64` y `ANDROID_KEYSTORE_PASSWORD`.
- **iPhone:** GitHub Actions → "App iPhone (App Store)". Hace el build en una Mac y lo sube a TestFlight. Necesita `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID` y `ASC_KEY_P8_BASE64`.
- Si cambias el ícono, los permisos o los plugins, sube `versionCode` en `mobile/android/app/build.gradle` y `MARKETING_VERSION` en el proyecto de Xcode.
