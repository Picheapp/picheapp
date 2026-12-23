# Website y comercio de Pichea Connect

Borrador sobre feature/digital-card-wallet. No activar en producción sin probar todo el proyecto. No depende de Shopify. Conserva Digital Card y el checkout anterior. Cada perfil tiene un website y varios locales. Los negocios del mismo titular comparten una cuenta Express por ambiente. Usar titulares distintos para entidades distintas.

## Prueba aislada

1. Usar Supabase de prueba con el esquema de Pichea y las migraciones de Connect y Digital Card aplicadas. Ejecutar scripts/connect-commerce.sql dos veces para comprobar idempotencia. Alternativamente usar PICHEA_COMMERCE_MIGRATE=1 con node scripts/migrate.mjs solo en una base de prueba preparada. La migración general también ejecuta otras operaciones. El build de Next no instala estas tablas automáticamente.
2. Definir PICHEA_CONNECT_ENABLED=1 y PICHEA_COMMERCE_ENABLED=1 solo en el entorno de prueba. Crear una ficha aprobada y habilitar su cuenta Connect. Usar NEXT_PUBLIC_SITE_URL con la URL HTTPS de ese entorno. El botón Website y comercio aparece en /panel/connect. Guardar el website, crear dos locales, añadir productos, platos y servicios, duplicar el catálogo y publicar. Las existencias finitas copiadas empiezan en cero.
3. Asignar correos que ya pertenecen a listing_team. Confirmar desde otra cuenta que solo ve las órdenes de sus locales y no puede editar precios, reembolsar ni configurar cobros. Validar la portada pública, fotos, enlace externo, selección de local y QR por mesa.
4. Conectar exclusivamente credenciales de prueba de la plataforma Stripe en ese entorno. PICHEA_COMMERCE_MODE=test, STRIPE_SECRET_KEY de prueba y STRIPE_WEBHOOK_SECRET del endpoint /api/stripe/webhook. Suscribir checkout.session.completed, checkout.session.async_payment_succeeded y checkout.session.expired. La prueba usa tarjeta. PICHEA_COMMERCE_FEE_BPS es una comisión opcional sobre el subtotal en puntos básicos, inicialmente cero. No se fija un IVU por defecto. El negocio define la tasa de cada local. Verificar la elegibilidad de la cuenta, el país, las capacidades y el contrato de comisiones antes de habilitar dinero real.
5. Desde Stripe Connect completar el alta de prueba de una cuenta Express. Comprobar charges_enabled, payouts_enabled y transfers. Verificar el destino, importe, comisión, IVU y propina en el panel de prueba. Intentar comprar el último artículo simultáneamente. Las órdenes pagadas aparecen en cocina. Una sesión abandonada retiene existencias hasta expirar (unos 32 minutos). Si falta un evento, usar Pagos pendientes para conciliar diez sesiones por lote. Confirmar que la repetición de eventos no duplica stock ni órdenes.
6. Probar el reembolso completo, la reversión de transferencia y la devolución de comisión. Solo se repone inventario automáticamente antes de comenzar la preparación. Los reembolsos pendientes, fallidos o hechos fuera del panel y las disputas requieren conciliación manual. Los cobros reales exigen además modo live, clave live y PICHEA_COMMERCE_ALLOW_LIVE=1. No compartir base de prueba y producción.
7. Para dominio propio, verificar control en el proveedor de hosting y configurar DNS y TLS antes de añadir un mapeo de host a slug en PICHEA_COMMERCE_DOMAINS (JSON, por ejemplo {"tienda.ejemplo.com":"mi-negocio"}). La raíz se reescribe a /web/mi-negocio. El enlace comercial externo es independiente de esta configuración. Stripe vuelve a la URL canónica. No se automatiza el alta DNS.

## Verificación

- node --experimental-strip-types --test tests/connect-commerce.mjs con Node 22.6+.
- Instalar @electric-sql/pglite@0.3.14 en un directorio temporal, copiar allí tests/connect-commerce-db.mjs y ejecutarlo desde la raíz del proyecto. Solo se usa una base en memoria.
- Ejecutar npx next build en el repositorio completo y probar el flujo móvil con roles separados antes de integrar.

## Límites y operación

El menú y el inventario por local son independientes del catálogo anterior. No vender el mismo stock limitado por los dos canales. La ficha aporta datos básicos y servicios. El enlace de reservaciones usa el sistema anterior. Un horario solicitado en la orden no bloquea una cita. Entrega recoge la dirección sin despacho ni tarifa automática. La cocina refresca cada 15 segundos y muestra hasta 500 órdenes abiertas. El historial muestra las últimas 100 del local. La tasa es única por local. El stock se guarda por artículo y los extras no tienen inventario individual.

Antes del lanzamiento añadir controles de abuso de reservas de inventario y monitoreo de conciliación, validar impuestos y tarifas, revisar acceso al dominio y ensayar reembolsos pendientes. Si se apaga PICHEA_COMMERCE_ENABLED se ocultan el panel y el website. Mantener el webhook y las tablas para procesar cobros pendientes. No borrar datos de ventas.
