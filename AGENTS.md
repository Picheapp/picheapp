# Pichea — guía para agentes (Codex, Claude Code, etc.)

Pichea es el directorio y marketplace de Puerto Rico: negocios, servicios, eventos, alquileres, Market y clasificados.
Está en vivo en https://picheapp.com. Todo el texto que ve la gente va en **español de Puerto Rico**.

## Cómo está hecho
- **Web:** Next.js 15 (App Router), React 19 y TypeScript. Sin Tailwind: los estilos están en `app/globals.css` y `components/*.css`.
- **Datos:** Supabase (Postgres, Auth y Storage). Lectura pública en `lib/db.ts` y escrituras con server actions en `app/actions/*.ts`.
- **Tablas de Pichea 3** (estadísticas, TV, noticias, ofertas): `lib/schema-v3.ts`. Solo crean cosas nuevas y se activan con el botón Activar en `/admin/estadisticas`. El código funciona sin ellas (muestra los totales de siempre).
- **Base de datos:** `scripts/migrate.mjs` corre en cada build (`npm run build`). Debe ser idempotente (`if not exists`, `on conflict do nothing`). Los cambios de tablas van ahí.
- **App móvil:** `mobile/` tiene un proyecto Capacitor 9 que abre https://picheapp.com dentro de la app. Lo que cambies en la web sale en la app sin subir otra versión.

## Comandos
```
npm install
npm run dev        # http://localhost:3000 (sin variables de Supabase usa datos de ejemplo de lib/data.ts)
npx next build     # revisa tipos y build sin correr la migración
```
Antes de dar algo por terminado, `npx next build` tiene que pasar.

## Ramas y publicación
- **`pichea-app-v2` es la rama de producción.** Vercel (proyecto `pichea-app`) publica esa rama en picheapp.com.
- Trabaja en una rama nueva (`fix/...` o `feature/...`) y abre un Pull Request hacia `pichea-app-v2`. No hagas push directo a producción.
- `main` es la versión vieja. No la uses de base.

## Dónde está cada cosa
| Qué | Dónde |
|---|---|
| Inicio | `app/page.tsx` (banner con `components/HomeHero.tsx`, columna lateral con `components/HomeAside.tsx`, estilos en `components/home-portal.css`) |
| Menú de computadora | `components/DeskHeader.tsx`, segunda línea del inicio en `components/HomeSubnav.tsx`, grupos de Explorar en `lib/explore-groups.ts`, estilos en `components/portal-header.css` |
| Buscar y filtros | `app/buscar`, `lib/filters.ts` y `components/Results.tsx` |
| Mapa | `app/mapa`, `components/ResultsMap.tsx` y `lib/towns.ts` (centros de pueblos) |
| Perfil del negocio | `app/negocio/[id]` |
| Añadir negocio | `app/publicar/ListingForm.tsx` (sube las fotos y los videos directo a Supabase Storage) y `createListing` en `app/actions/index.ts` |
| Paneles | `/panel` (negocio), `/perfil`, `/vender`, `/admin` y `/sistema`. El menú es `DTabs` en `components/Dash.tsx` |
| Categorías | `lib/data.ts` (`categories`) |
| Estadísticas | `lib/stats.ts` (tabla `pichea_events`), `/panel/estadisticas`, `/admin/estadisticas`, conteo en `components/Hit.tsx` y `app/api/hit` |
| Pichea TV | `lib/tv.ts` (tabla `tv_videos`), `components/TvSlider.tsx`, `/tv`, `/admin/tv` |
| Noticias y blog | `lib/news.ts` (tabla `posts`, bot con RSS + Pichea AI, cita la fuente, todo entra pendiente), `/noticias`, `/admin/noticias`, cron `/api/cron/noticias` |
| Ofertas pagadas y cupones con QR | `lib/deals.ts`, `lib/offers.ts`, `app/actions/deals.ts`, `app/actions/offers.ts`, `/ofertas`, `/panel/ofertas`, `/admin/ofertas`, check-in en `/panel/checkin` |
| Pichea AI para negocios | `/panel/ai` y `app/api/ai/negocio` |
| Estilos más nuevos | `components/v5.css`, que se carga último y gana sobre los demás |
| App iPhone y Android | `mobile/` (ver `mobile/LEEME-SUBIR-A-LAS-TIENDAS.md`) |

## Reglas del producto
- **Fotos:** en el inicio solo salen negocios con foto propia. No uses fotos genéricas por categoría en las fichas; las 8 tarjetas de categorías usan fotos reales de Puerto Rico con crédito (`lib/home-photos.ts`). Si la misma foto sale en negocios distintos, `lib/db.ts` la quita (`repeatedPhotos`). En la búsqueda salen todos los negocios, primero los que tienen foto.
- **Mapa:** usa `lat` y `lng` reales. El GPS real de los negocios viejos está en `lib/listing-coords.json` y `scripts/migrate.mjs` lo aplica en cada build: no borres ese paso. Si no hay, usa el centro del pueblo y márcalo como "aproximado". Nunca muevas puntos al azar.
- **Marca:** rojo `#F52235`, negro `#000`, letra Inter. El encabezado del inicio y de los paneles es negro.
- **Google Places:** solo dentro del tope gratis (`lib/importer/google.ts`). No guardes datos de Google fuera del `place_id`.

## Notificaciones push
- Todo pasa por `notify()` en `lib/auth.ts`: guarda el aviso en Pichea y además lo manda por push (`lib/push.ts`). Para avisar a alguien, usa `notify()`, no insertes directo en `notifications`.
- Aparatos: tabla `push_subscriptions` (`scripts/push.sql`). API: `/api/push` (guardar y borrar) y `/api/push/prueba`. Botón: `components/PushToggle.tsx`. Aviso en el inicio: `components/PushPrompt.tsx`. Envío a todos: `/admin/push`.
- Web (Chrome, Android y iPhone con Pichea en la pantalla de inicio): `public/sw.js` y las variables `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT`.
- App de iPhone: directo por Apple (APNs). Variables `APNS_KEY_P8`, `APNS_KEY_ID` y `APPLE_TEAM_ID`. El permiso está en `mobile/ios/App/App/App.entitlements`.
- App de Android: Firebase. Pon `mobile/android/app/google-services.json`, configura la variable `FIREBASE_SERVICE_ACCOUNT` y luego `NEXT_PUBLIC_PUSH_ANDROID=1`. **No pongas esa última sin el google-services.json en la app publicada:** la app de Android se cerraría al activar las notificaciones.

## Secretos
Las claves están en las variables de Vercel (Supabase, Stripe, Resend, Google, etc.). **Nunca** las pongas en el código ni las subas a git. Tampoco la llave de firma de Android (`*.jks`, `keystore.properties`).

## Apps de las tiendas
- **Android:** GitHub Actions → "App Android (Google Play)". Saca el `.aab` firmado. Necesita los secretos `ANDROID_KEYSTORE_BASE64` y `ANDROID_KEYSTORE_PASSWORD`.
- **iPhone:** GitHub Actions → "App iPhone (App Store)". Hace el build en una Mac y lo sube a TestFlight. Necesita `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID` y `ASC_KEY_P8_BASE64`.
- Si cambias el ícono, los permisos o los plugins, sube `versionCode` en `mobile/android/app/build.gradle` y `MARKETING_VERSION` en el proyecto de Xcode.
