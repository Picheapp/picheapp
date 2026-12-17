# Pichea en Workers Free

La rama codex/cloudflare-beta integra ef43a5c, los 33 commits hasta 22a405b y el trabajo local guardado en eacb2f1. Se portaron selectivamente los iconos, banners y controles de destino de las ramas de revisión bf4391e y 25a6f30. La liquidación alternativa de 25a6f30 no es compatible con los importes de Connect ni con los pagos de reservas. Se mantiene la implementación de la rama de rediseño.

## Codex y Claude Code

Usar Node 24 LTS y npm en la raíz con una copia limpia. En esta máquina se compiló en D:/Pichea-Codex-Cloudflare-20261217/app por falta de espacio en C. Mantener una sola fuente de verdad en Git. El comando de publicación envía la versión directamente a Cloudflare y solo apunta a pichea-migration-c041 en workers.dev, sin ruta o dominio personalizado. Esa URL es pública.

1. Instalar con npm ci. Usar una cuenta en Workers Free, sin activar planes ni recursos de pago.
2. Ejecutar npm run test:release-safety y npm run db:validate. La segunda prueba usa PGlite con sustitutos locales de auth y storage. No valida los permisos efectivos de Supabase remoto.
3. Ejecutar npm run cf:login y autorizar el acceso en Cloudflare. Comprobar la cuenta con npx cf auth list.
4. Ejecutar npm run cf:beta. Compila, empaqueta, prueba con workerd, simula y publica. Para una simulación sin subir archivos ejecutar npm run cf:build, npm run test:worker y npm run cf:check. La salida precompilada se encuentra en .cloudflare/output. No editarla a mano.
5. Verificar en la URL devuelta las páginas, los recursos estáticos, el mapa, el registro, la recuperación de contraseña, los roles, las cargas, las reservas y la tienda. Medir CPU y errores reales antes de plantear cambios de dominio.

## Conexiones de la beta

Por defecto se usan datos de ejemplo. No copiar .env.local, POSTGRES_URL ni secretos de Vercel. El proyecto fyxmsqeciembhosdhfyy aparece en la aplicación pública. No usarlo en esta beta. En otro proyecto de Supabase, configurar Auth con el origen workers.dev de la beta, /auth/callback y la ruta de recuperación. Proveer NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY y NEXT_PUBLIC_SITE_URL en el entorno de compilación. Reconstruir cuando cambien.

En el Worker de beta, definir BETA_ORIGIN como el origen HTTPS de la beta sin barra final. Usar secretos del Worker para SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAILS, GOOGLE_PLACES_API_KEY, AI_GATEWAY_API_KEY y CRON_SECRET según corresponda. Restringir las APIs y sus cuotas antes de habilitarlas. El mapa público usa enlaces y mapas existentes. No se activa facturación de Google. Mantener ALERTS_ENABLED desactivado hasta disponer de destinatarios de prueba. La tarea de avisos corre cada quince minutos y requiere remitentes aislados de Twilio y Resend. Ver docs/portal-comercios.md.

En Stripe sandbox, apuntar checkout.session.completed y checkout.session.async_payment_succeeded al origen de la beta más /api/stripe/webhook. Usar STRIPE_SECRET_KEY de prueba y STRIPE_WEBHOOK_SECRET propio del destino. Mantener Connect y pagos de reservas desactivados hasta verificar cuentas de prueba, conciliación, duplicados, cancelaciones y reembolsos. No modificar el endpoint de Vercel.

## SQL y respaldo

npm run build solo compila Next.js. La única ejecución remota prevista es manual con npm run db:migrate -- staging y las referencias PICHEA_MIGRATION_STAGING_PROJECT_REF, PICHEA_MIGRATION_PRODUCTION_PROJECT_REF y PICHEA_MIGRATION_STAGING_DATABASE_URL de conexión directa. Revisar el contenido de scripts/schema.mjs, incluyendo semillas, y tomar respaldo antes de cualquier migración remota. Nunca configurar credenciales de migración en un Worker.

Conservar el deployment actual de Vercel y sus variables. No cambiar DNS, dominios de Auth ni webhooks de producción con estos comandos. Si falla la beta, dejar Vercel atendiendo el tráfico y revertir la versión del Worker en Cloudflare. Antes de un corte real, establecer un solo emisor de cron y webhook, comprobar cuentas y datos, y documentar los registros DNS anteriores para restaurarlos.
