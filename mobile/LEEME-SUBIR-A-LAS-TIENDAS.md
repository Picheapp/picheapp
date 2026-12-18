# Pichea 2.0 — Apps para App Store y Google Play

Este paquete contiene la app nativa de Pichea para iPhone y Android. La app abre **picheapp.com** dentro de una app de verdad, con su ícono, su pantalla de inicio, la barra de estado en negro y permisos de ubicación, cámara y fotos. Cada mejora que publiques en la web aparece también en la app, sin tener que subir otra versión.

## Qué hay dentro

| Carpeta | Qué es |
|---|---|
| `android/` | Proyecto de Android Studio. De aquí sale el archivo `.aab` para Google Play. |
| `ios/` | Proyecto de Xcode. De aquí sale el build para App Store Connect. |
| `capacitor.config.json` | Configuración: nombre **Pichea**, ID `com.pichea.app` y la dirección https://picheapp.com |
| `assets/` | Ícono y splash originales (fondo negro). Ya se generaron todos los tamaños de Android e iOS. |
| `www/` | La página que se ve si no hay internet. |
| `store/` | Lo que se sube en las tiendas: íconos, gráfico destacado, capturas y textos. |

Versión: **2.0** (Android versionCode 20, iOS 2.0, build 1).

## Antes de empezar: ¿actualizar la app vieja o publicar una nueva?

Pichea ya está en las dos tiendas desde 2021 (la app hecha con FluxBuilder). Para que esta versión **reemplace** a la vieja y la gente reciba la actualización:

1. **ID de la app.** En Google Play Console, el ID aparece debajo del nombre de la app (ejemplo `com.algo.pichea`). En App Store Connect, en App Information, aparece como Bundle ID. Pon ese mismo ID en tres sitios:
   - `capacitor.config.json` → `"appId"`
   - `android/app/build.gradle` → `applicationId` y `namespace`
   - En Xcode: Target App → Signing & Capabilities → Bundle Identifier
   Luego corre `npx cap sync`.
2. **Llave de firma de Android.** Google Play solo acepta la actualización si se firma con la misma llave de subida (*upload key*) de la app vieja. Si FluxBuilder la tenía y no la tienes, en Play Console → Configuración de la app → Integridad de la app → **Solicitar restablecimiento de la llave de subida**.
3. **Número de versión.** Tiene que ser mayor que el de la versión que está publicada ahora. Si la vieja tiene versionCode mayor de 20, súbelo en `android/app/build.gradle`.

Si prefieres publicarla como **app nueva**, deja `com.pichea.app` y créala como app nueva en las dos consolas.

## Google Play (Android)

Necesitas: Android Studio, en Windows o Mac.

1. Instala Node.js 24 o más nuevo. En esta carpeta corre `npm install` y luego `npx cap open android`.
2. En Android Studio: **Build → Generate Signed App Bundle / APK → Android App Bundle**.
3. Escoge tu keystore, que es la llave de subida (ver el paso 2 de arriba), o crea una nueva si la app es nueva. **Guarda el keystore y su contraseña en un lugar seguro.** Sin ese archivo no se puede actualizar la app.
4. Sale `android/app/release/app-release.aab`.
5. En Play Console → tu app → **Producción → Crear versión nueva** → sube el `.aab`.
6. En **Ficha de Play Store** usa:
   - Ícono: `store/icono-google-play-512.png`
   - Gráfico destacado: `store/grafico-destacado-google-1024x500.png`
   - Capturas de teléfono: `store/capturas-android/` (1080×2340)
   - Textos: `store/textos-tiendas.md`
7. Completa la Seguridad de los datos: la app usa la ubicación (opcional), tiene cuentas de usuario y guarda fotos que sube el negocio. Después envía la app a revisión.

## App Store (iPhone)

Necesitas: una Mac con Xcode y la cuenta de Apple Developer ($99 al año).

1. En esta carpeta: `npm install`, y luego `npx cap open ios`.
2. En Xcode: Target **App** → **Signing & Capabilities** → escoge tu Team. Confirma el Bundle ID (ver arriba).
3. Arriba escoge **Any iOS Device (arm64)** y luego **Product → Archive**.
4. En el Organizer: **Distribute App → App Store Connect → Upload**.
5. En App Store Connect → tu app → nueva versión **2.0** → selecciona el build y luego:
   - Capturas de 6.9": `store/capturas-iphone-6.9/` (1320×2868)
   - Ícono 1024: lo toma del build (también está en `store/icono-app-store-1024.png`)
   - Textos: `store/textos-tiendas.md`
   - Privacidad: https://picheapp.com/privacidad
6. Envía la app a revisión.

### Ojo con la revisión de Apple
Apple rechaza apps que son "solo una página web" (regla 4.2). Lo que más ayuda a que la aprueben:
- En las notas de revisión, explica que la app tiene cuentas, mensajes, reservas, boletos con QR, mapa con ubicación y publicación de negocios con cámara y fotos. Es decir, que es un servicio, no solo un folleto.
- Deja una cuenta de prueba (usuario y contraseña) en las notas de revisión.
- Si la rechazan por 4.2, el siguiente paso es añadir notificaciones push nativas (`@capacitor/push-notifications`). Con eso suele pasar.

## Cosas que debes cambiar antes de subir

- **Logo en alta resolución.** El único logo que había en el proyecto mide 256 px, y lo agrandé a 1024. Se ve bien en el teléfono, pero si tienes el logo original (PNG de 1024 o más, o vectorial), ponlo en `assets/icon-only.png` y corre `npx @capacitor/assets generate --iconBackgroundColor "#000000" --splashBackgroundColor "#000000"`.
- **Capturas.** Son del sitio en vivo, con el inicio nuevo (negro, con la ubicación y el banner).

## Cambiar algo después

- Lo que cambies en picheapp.com sale en la app al momento.
- Hay que subir otra versión a las tiendas solo si cambias el ícono, los permisos o los plugins nativos. En ese caso, sube versionCode/build, corre `npx cap sync` y repite los pasos.

## Notificaciones push en las apps

**iPhone (no necesita Firebase):**
1. En developer.apple.com → Certificates, IDs & Profiles → **Keys** → **+**. Marca **Apple Push Notifications service (APNs)** y descarga el archivo `.p8`. Solo se puede bajar una vez.
2. En Vercel → proyecto pichea-app → Settings → Environment Variables añade:
   - `APNS_KEY_P8` = el contenido completo del archivo `.p8`
   - `APNS_KEY_ID` = el Key ID de esa llave
   - `APPLE_TEAM_ID` = tu Team ID
3. Crea el build del iPhone otra vez (GitHub Actions → "App iPhone (App Store)"). Ya trae el permiso de notificaciones.

**Android (usa Firebase, gratis):**
1. Ve a console.firebase.google.com → Crear proyecto "Pichea" → Añadir app → Android, con el paquete `com.pichea.app`.
2. Descarga `google-services.json` y ponlo en `mobile/android/app/`.
3. En Firebase → Configuración del proyecto → **Cuentas de servicio** → Generar nueva clave privada. En Vercel crea la variable `FIREBASE_SERVICE_ACCOUNT` y pega ahí el contenido completo de ese JSON.
4. Crea otra vez el `.aab` (sube `versionCode`) y súbelo a Google Play.
5. Cuando esa versión esté publicada, añade en Vercel `NEXT_PUBLIC_PUSH_ANDROID=1` y vuelve a publicar la web.
