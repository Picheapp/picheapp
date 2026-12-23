# Apple Wallet · Pichea Digital Card

Esta integración no usa las claves .p8 de Sign in with Apple, APNs ni App Store Connect.

1. En **Apple Developer → Certificates, Identifiers & Profiles → Identifiers**, selecciona **Pass Type IDs** y registra uno dedicado a la empresa, por ejemplo `pass.com.picheapp.digitalcard`. Debe hacerlo el Account Holder o un Admin con acceso a Certificates, Identifiers & Profiles. Conserva el Team ID de ese mismo equipo.
2. Genera una clave **RSA** y un CSR en el equipo seguro del titular (Keychain Access en macOS u OpenSSL en un equipo administrado). Guarda la clave privada ahí; sube a Apple **solo el CSR**.
3. Crea un certificado **Pass Type ID Certificate**, selecciona ese ID y carga el CSR. Descarga el certificado de Apple y el certificado intermedio WWDR que corresponda al emisor que indica el certificado. Convierte los certificados DER a PEM si fuera necesario. Si se usa OpenSSL: `openssl x509 -inform DER -in certificate.cer -out certificate.pem`.
4. Carga en el gestor de variables del proyecto, nunca en GitHub ni chat, los PEM codificados en base64 de una sola línea: `PICHEA_WALLET_CERT_B64` (certificado Pass Type ID), `PICHEA_WALLET_KEY_B64` (clave RSA), `PICHEA_WALLET_WWDR_B64` (intermedio WWDR). Si la clave va cifrada, configura `PICHEA_WALLET_KEY_PASSPHRASE`. Marca valores sensibles y usa solo el ambiente previsto.
5. Configura `PICHEA_WALLET_PASS_TYPE_ID`, `PICHEA_WALLET_TEAM_ID` y finalmente `PICHEA_WALLET_ENABLED=1` en Preview. Redeploy Preview. Abre una tarjeta activa en Safari de iPhone, pulsa **Añadir a Apple Wallet**, añade el pase y confirma que el QR abre la ficha pública correcta. Verifica que guardar contacto sigue descargando un vCard y que tarjetas desactivadas no emiten pases.
6. Tras validar Preview, repite en Producción. No subir secretos a repositorios, tickets ni mensajería. Antes de vencimiento del certificado, reemite para el mismo Pass Type ID y redeploy. No se incluye un servidor de actualización ni revocación de pases ya instalados: el QR siempre apunta a la ficha pública actual y esta deja de abrir si se desactiva.

**Nota sobre Preview:** `PICHEA_CONNECT_ENABLED` solo está en Producción, así que en Preview las tarjetas no abren y no se puede probar el pase. Para probar ahí, activa también esa variable en Preview.

**Pase:** diseño negro con franja azul y la X (`lib/wallet-strip.tsx` dibuja la franja con el nombre y el puesto; `lib/wallet-images.ts` tiene el logo). Al frente van negocio, teléfono y email. El reverso lleva enlaces que se tocan, porque Apple no permite botones propios al frente. El QR usa el enlace fijo `/connect/c/<id>`. En la app de iPhone el botón abre Safari (`components/WalletLink.tsx`).

[Apple: Building a Pass](https://developer.apple.com/documentation/walletpasses/building-a-pass) · [Apple: Register a pass type ID](https://developer.apple.com/help/account/identifiers/register-a-pass-type-id)

## Google Wallet

El código está listo y apagado. Se prende con tres variables en Vercel (Production). La llave es secreta: nunca va en el código.

- `PICHEA_GOOGLE_WALLET_ENABLED` = `1`
- `PICHEA_GOOGLE_WALLET_ISSUER`: el Issuer ID de Google Pay & Wallet Console (solo números)
- `PICHEA_GOOGLE_WALLET_KEY`: el archivo JSON completo de la cuenta de servicio

La cuenta de servicio tiene que estar añadida como usuario en la consola de Wallet, con la Google Wallet API prendida. En modo demo solo la pueden guardar cuentas de prueba, hasta que Google apruebe la publicación.

**Botón:** es el oficial de Google (`public/wallet/google-wallet-es.svg` y `-en.svg`, versiones esUS y enUS de los assets de Google). No se le cambia color, letra ni forma; solo el tamaño, con mínimo 48 px de alto y 8 px libres alrededor (`.google-wallet-button` en `components/v5.css`). En Android sale solo Google, en iPhone solo Apple y en computadora los dos. Sale en la tarjeta pública, en la vista previa del panel, en cada tarjeta del panel y en el demo de `/tarjeta-digital`. Esa página menciona la Billetera de Google solo cuando está prendida.

## Tarjeta y citas

`connect_profiles` guarda portada, foto, enlaces y estilo de cada tarjeta. `connect_booking` guarda el horario del negocio y `connect_appointments` las citas. `connect_book` revisa horario, choques y límites en la base de datos. Si falta alguna tabla, la tarjeta sigue abriendo con sus datos básicos.
