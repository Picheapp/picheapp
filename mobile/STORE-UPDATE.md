# PICHEA: actualización de las fichas existentes

Candidato 6.5.0. Esta rama no despliega la web. La app conserva https://picheapp.com en Vercel; no apunta a la beta de Cloudflare.

| Tienda | Registro existente | Identificador |
| --- | --- | --- |
| Apple | [PICHEA, ID 1562496001](https://apps.apple.com/us/app/pichea/id1562496001) | com.picheapp.picheapp |
| Google Play | [PICHEA, Pichea LLC](https://play.google.com/store/apps/details?id=com.app.pichea) | com.app.pichea |

No crear fichas nuevas. El ID de Capacitor sigue iOS; Gradle define explícitamente el applicationId de Android. El namespace Java de Android no cambia.

## Validar y firmar
- iOS: Mac con Xcode 26 o posterior y acceso al equipo de Pichea LLC. Sincroniza Capacitor, verifica en App Store Connect que 6.5.0 y el número de build estén libres, asigna el equipo, archiva y sube a TestFlight. Prueba en iPhone/iPad; verifica privacidad de SDKs y permisos.
- Android: comprueba en Play Console el mayor versionCode cargado en cualquier pista. Usa el siguiente número disponible y la llave de subida actual. Tras sincronizar Capacitor, ejecuta desde mobile/android: `./gradlew bundleRelease -PpicheaVersionCode=<siguiente>`. El 20 del proyecto es un valor de desarrollo, no un número de publicación confirmado. Verifica paquete, número y certificado del .aab antes de subir a prueba interna.
- En ambos: prueba actualización sobre la app actual, inicio sin conexión (pantalla de recuperación), navegación y regreso, búsqueda y mapa, permisos de ubicación, fotos, acceso y recuperación de cuenta. Comprueba borrado dentro de la app y ajustes de moderación/reportes antes de revisión. Prueba una reserva completa si se ofrece; no anuncies ni actives cobros sin validar. Revisa las reglas de compra digital antes de ofrecer promociones pagadas dentro de la app.
- Actualiza la política, App Privacy / Data Safety, clasificación, capturas reales e instrucciones de revisión. Si hay pantallas cerradas por cuenta, provee credenciales de prueba por el canal privado de revisión de la tienda.

## Texto de tienda para ajustar después de validar el build
**Subtítulo:** Descubre Puerto Rico cerca de ti

**Novedades:** Rediseñamos PICHEA para que puedas explorar negocios, eventos y servicios de Puerto Rico desde una búsqueda más clara y un mapa interactivo. Encuentra sitios cerca de ti y guarda tus favoritos.

Nada de lo anterior indica que haya un binario firmado, un envío o una fecha de aprobación confirmada.
