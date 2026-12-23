# Digital Card en Pichea

Connect gestiona las tarjetas. Conservamos los enlaces públicos y QR existentes bajo /connect y la administración en /panel/connect y /sistema/connect.

## Activación

1. Verifica que existan listings, listing_team y los roles de Supabase. Si la base todavía no tiene Connect, aplica una sola vez 20261219011900_connect_pilot.sql y 20261219013900_connect_editor_catalog.sql en ese orden. No repitas esas dos migraciones en el piloto.
2. Aplica 20261222221500_digital_card.sql antes del cambio de la web. Prueba primero con datos ficticios. La migración actualiza la vista y añade tablas con acceso exclusivo del servidor. No hay cambios de cobro.
3. Activa PICHEA_CONNECT_ENABLED=1. El administrador verifica el dueño y habilita el negocio y sus cupos. En Equipo añade a los empleados. El dueño publica tarjetas de negocio, proveedor independiente o del equipo, gerente y empleado. Los puestos no confieren permisos administrativos. El correo del equipo identifica al miembro y no se publica. Al retirar a alguien, revisa también los pases ya guardados. El QR web deja de resolver, pero las copias sin conexión siguen en los dispositivos.
4. El escáner usa Pichea AI mediante el gateway existente. La imagen se envía al modelo tras seleccionarla. El usuario revisa y autoriza antes de guardar. Los contactos aparecen en el CRM de Pichea para el dueño. No hay consentimiento implícito de mercadeo. CSV exporta los registros filtrados entre los 1,000 más recientes. La descarga vCard permite importación manual.
5. Para desactivar, apaga el indicador y vuelve a desplegar. Conserva los datos privados.

## Apple Wallet

Registra un identificador de pase y emite el certificado correspondiente desde Apple Developer. Configura solo en servidor APPLE_TEAM_ID, CARD_PASS_ID y el contenido PEM codificado en base64 de cada archivo en CARD_CERT_BASE64, CARD_KEY_BASE64 y CARD_WWDR_BASE64. Usa el certificado intermedio de Apple que corresponda al firmante. Para una clave privada cifrada, añade CARD_KEY_PASSWORD. Nunca uses las claves de inicio de sesión o de notificaciones de Apple para firmar pases.

Prueba en Safari de iPhone con una tarjeta publicada. Añade el pase y escanea el QR desde otro dispositivo. Verifica el rechazo al despublicar. Los datos impresos en un pase son una instantánea. Vuelve a descargar el pase si cambian. AirDrop depende del menú nativo. Para la pantalla bloqueada selecciona manualmente el fondo descargado. En dispositivos sin Web NFC copia el enlace para programar la etiqueta.

## Pruebas

Con Node 24 ejecuta node --test tests/connect-card.test.mjs tests/connect-checkout-test.mjs tests/digital-card.test.mjs y npx next build. Para la prueba aislada instala @electric-sql/pglite sin guardar cambios de dependencias y ejecuta node tests/connect-db-local.mjs. Verifica también equipo cruzado, límites, permisos, desactivación y contactos duplicados.
