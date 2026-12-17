# Pichea para negocios

## Activación por entorno

El build ejecuta scripts/migrate.mjs si hay conexión a Postgres. Revisar a qué base apunta la vista previa antes de publicar. El script incorpora reglas de reserva, detección de conflictos, enlace de taquilla, preferencias y cola de avisos, índice de pagos de reserva y actualización de pichea_apply_payment. La carga correcta de la aplicación requiere que esa migración termine.

## Cobros

Los planes actuales son compras de 30 días. Reclamar cuesta cero. Las campañas conservan el precio diario de configuración. El indicador de presupuesto por clic no genera cargos.

Para Stripe Connect usar primero un entorno de prueba con STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET del mismo entorno. En STRIPE_CONNECT_ACCOUNTS guardar un objeto JSON que asocie cada UUID de dueño verificado con su cuenta acct_ habilitada para transferencias. Confirmar la titularidad independientemente antes de vincularla. La vinculación es manual y por dueño. STRIPE_CONNECT_ENABLED=true habilita pedidos y boletos para esos dueños. El resto sigue el flujo anterior de la plataforma. STRIPE_BOOKINGS_ENABLED=true habilita el botón en reservas confirmadas con cuenta conectada. Requiere la migración y el webhook /api/stripe/webhook para checkout.session.completed y checkout.session.async_payment_succeeded.

La venta base de $100 produce $110 de cargo y $10 de application fee. El comercio recibe $100. El procesamiento y los contracargos corresponden a Pichea. Las devoluciones y disputas requieren gestión manual en Stripe, incluida la decisión sobre la reversión de la transferencia. Revisar pagos pendientes antes de cancelar una reserva. El pago en puerta y las taquillas externas no usan este flujo.

## Avisos

Configurar un remitente de correo verificado y RESEND_API_KEY y PICHEA_FROM. Para SMS configurar Twilio en Supabase Auth para verificar cambios de teléfono y TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN y TWILIO_FROM para avisos. El consentimiento se guarda en /perfil?tab=ajustes. El código por SMS verifica un teléfono de usuario autenticado. No reemplaza el registro por correo.

Definir CRON_SECRET y programar GET /api/cron/alerts con Authorization Bearer y dicho secreto. Procesa hasta diez trabajos por llamada. Revisar estados failed y sending antes de reintentar manualmente para evitar mensajes duplicados. Los avisos dependen de la creación de una notificación interna.

## Google

GOOGLE_PLACES_API_KEY habilita la búsqueda en /publicar. Se reutilizan los topes del importador. El formulario vincula el identificador y muestra coincidencias de negocios aprobados. El comerciante aporta sus datos.
