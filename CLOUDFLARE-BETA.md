# Pichea Beta en Cloudflare Workers Free

La beta propuesta es pichea-beta; no configura rutas ni dominios personalizados.
Vercel sigue sirviendo el dominio público. No necesita R2, Hyperdrive ni Images.

1. Usa Node 24. Ejecuta npm ci, npm run cf:build y npm run cf:check.
   El último comando solo simula el despliegue, sin subir nada.
2. Ejecuta npm run cf:preview. Prueba inicio, escritorio y móvil, búsqueda,
   mapa, publicación, panel, PWA y las redirecciones de páginas privadas.
3. Un ensayo completo requiere Supabase aislado con datos ficticios y, para
   pagos, Stripe Sandbox. Para Next, la URL y clave pública de Supabase deben
   existir al compilar y al correr. Configura NEXT_PUBLIC_SITE_URL y los
   callbacks al dominio de la beta. Las claves privadas solo van en secretos
   del Worker. No copies claves ni datos de Vercel producción ni las compartas.
4. El workflow manual solo valida el build; no usa tokens ni publica el Worker.
   Un despliegue beta es una acción separada. No cambies DNS ni toques Vercel.

Consulta https://developers.cloudflare.com/workers/platform/limits/ antes de
publicar. Valida CPU, memoria, subsolicitudes y errores 1102 en un ensayo real.
El límite del bundle es 64 MiB sin comprimir; el build local no verifica CPU.
Si no pasa Free, mantén Vercel; no actives un plan pago sin aprobación.

## Despliegue directo desde Codex o Claude Code

En la raíz del proyecto, con una sesión Wrangler de tu cuenta Cloudflare:

```sh
npm ci
npx wrangler login
npx wrangler whoami
npm run cf:build
npm run cf:check
npm run cf:deploy
```

Usa la cuenta de PICHEA. No selecciones Workers Paid ni agregues rutas al dominio
principal. Este comando no depende de que GitHub ejecute un workflow. El workflow
manual, si se usa, valida el artefacto solamente y no publica nada.

## Conectar servicios sin usar producción

- **Supabase:** proyecto aislado con datos ficticios. Define
  `PICHEA_BETA_SUPABASE_PROJECT_REF`, `NEXT_PUBLIC_SUPABASE_URL` y una clave
  pública (ANON o PUBLISHABLE) que correspondan a ese proyecto. Define URL y
  clave pública al compilar y al ejecutar. El servidor puede usar la clave
  privada del proyecto aislado como secreto de Wrangler; nunca la clave real.
  Configura el callback de Auth a la URL exacta de la beta. Revisa y aplica
  las migraciones desde una terminal controlada fuera del build, incluyendo
  `scripts/stripe-settlement.sql` en staging si vas a probar Stripe. No conectes
  la base viva a la beta.
- **Stripe:** la beta queda con Checkout desactivado. Para probar, usa solo
  Stripe Sandbox, un endpoint de prueba separado, secreto de webhook de esa
  prueba, `STRIPE_SANDBOX_RETURN_ORIGIN`, `PICHEA_ISOLATED_PAYMENTS=true` y
  `STRIPE_CHECKOUT_ENABLED=true`. Verifica importe, moneda, actualización y
  reintento antes de activar. No se cambia el webhook real. Connect y depósitos
  en tarjeta para reservaciones no se habilitan para esta beta.
- **Google y mapas:** Leaflet/OSM no requieren una clave de Google. Places y
  reseñas se mantienen opcionales; no pruebes importación ni geocodificación
  por lotes. Autoriza y limita cualquier servicio que pueda facturar.
- **AI y avisos:** no traslades una variable OIDC de Vercel. Deja API de IA,
  Resend y Twilio sin secretos en la demo. El endpoint de avisos y el
  manejador de cron existen, pero no instales una frecuencia ni habilites
  `PICHEA_CRON_ENABLED` hasta tener un destino de prueba y la cola aislada.
- **Corte de producción:** prueba inicio, búsqueda, ads, ficha, publicación,
  login/Auth y permisos de comerciante/admin, reserva/agenda, Market, QR,
  checkout/webhook, avisos, PWA y móvil. Revisa CPU y errores en Workers Free.
  Guarda un rollback a Vercel y conserva los registros de correo. Cambia el
  dominio solo con una beta funcional validada y la aprobación del usuario.
