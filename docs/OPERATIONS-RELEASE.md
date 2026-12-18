# Pichea — Operaciones, fidelización y comunidad (fase 2)

## Rutas
- /panel/mesas: plano por zonas 8×8, capacidad, reservas confirmadas del día, turnos y clientes sin reserva. Los cambios son operativos, no inventario de reservas online ni check-in automático.
- /panel/clientes: CRM hasta 300 contactos recientes, historial resumido, etapas, notas y fecha de seguimiento, conversación y WhatsApp manual solamente con consentimiento. /perfil/contacto permite autorizar/revocar un número proporcionado por el cliente (no verificado por SMS). Nunca se envían campañas automáticamente. /api/cron/clientes entrega avisos internos diarios al dueño si CRON_SECRET y Vercel Cron están configurados, sin datos de cliente en la notificación.
- /comunidad: feed público moderado, perfiles opt-in, publicaciones de texto ligadas opcionalmente a visitas, likes, reportes, seguir y vista Siguiendo. Pichea Elite revisa solicitudes con actividad en tres negocios distintos; no requiere reseñas positivas.
- /admin/comunidad: moderación humana de experiencias y membresías; señales heurísticas calculadas sobre hasta 1,500 reseñas recientes (texto largo repetido, ráfagas y concentración de calificaciones). No es un detector concluyente de fraude y no oculta reseñas.
- /recompensas y /panel/recompensas: créditos no monetarios por reservas confirmadas con check-in, distintos de puntos existentes. Inventario transaccional, códigos privados de un solo uso. Condiciones del beneficio definidas por cada comercio. Se excluye reclamar/canjear en negocios propios; no se descuenta de dinero ni se procesa pago.
- /panel/portafolio: hasta 30 proyectos con foto de la galería del negocio; se omiten del perfil fotos que ya no estén en la galería.
- Menús agrupados, tarjetas adaptables, plano navegable, integración en Explorar, Perfil, Panel y Admin.

## Migraciones
Ejecutar scripts/community.sql (fase anterior), scripts/operations.sql y scripts/portfolio.sql. Idempotentes; accesos de tablas nuevos revocados a anon, authenticated y public; RLS habilitada; funciones security invoker con search_path vacío y grants exclusivos de service_role. No se insertan registros ficticios. El cron requiere CRON_SECRET y despliegue de producción. La migración no conecta proveedores.

## QA de aceptación antes de publicar
- Con un negocio de prueba y dos usuarios, comprobar que no se puede leer/escribir un negocio o contacto ajeno; sentar una reserva de hoy o turno una sola vez; liberar, limpiar, bloquear; intentar sobrecapacidad y colisión de celdas.
- Revocar contacto y comprobar desaparición del enlace de WhatsApp; verificar aviso interno una vez por fecha; número de teléfono autorreportado no verificado.
- Publicar experiencia, revisar como admin, reportar, retirar y desactivar autor. Verificar like único y solicitud Elite.
- Crear oferta de prueba, reclamar check-in, intentar canjes simultáneos, validar código una sola vez, intentar código de otro comercio y comprobar saldo/stock.
- Comprobar portafolio después de retirar una imagen de la galería.
- Probar rutas con dos roles, escritorio y móvil.
- Pendiente de integraciones externas: envío automático de WhatsApp/SMS (proveedor, plantillas aprobadas, números verificados y permisos), disponibilidad externa confirmada y recomendaciones personalizadas. No activar costes automáticamente.

La recepción virtual con IA queda fuera de esta versión por decisión del titular. No conectar proveedores telefónicos. Las tablas de la preparación previa se conservan sin acceso y sin uso.

## Tiempo en el inicio
Puerto Rico completo es la opción predeterminada (también al llamar /api/weather sin un pueblo). El resumen utiliza las observaciones recientes de las estaciones oficiales disponibles, con rango en Fahrenheit y desglose regional. Indica explícitamente que las estaciones son principalmente costeras y que no hay lectura para una región cuando falta información; no infiere la temperatura de todo el territorio. El usuario puede seleccionar un pueblo específico o usar su ubicación voluntariamente; la selección de ubicación general del inicio no cambia el tiempo por defecto.

La sección de tiempo aparece cerrada inicialmente como una barra compacta con ubicación, temperatura/rango observado y flecha. El usuario puede desplegarla para consultar estaciones por región, actualizar la selección de municipio y usar geolocalización voluntaria.

## Discovery modules and ES/EN
- Public /radar: approved events, active offers and posted-hour open businesses. Municipality and date filters.
- Signed-in /trip, /perfil/calendario, /perfil/alertas: private trips, agenda (includes bookings and tickets), opt-in alerts; no route optimization or external delivery. Vercel cron /api/cron/alertas at 8 AM PR, requires CRON_SECRET in production.
- /perfil/reclamaciones, /panel/reputacion, /admin/reclamaciones: cases associated with user's actual booking or order; private messages, merchant/team scope, admin resolution, no automatic financial adjustment. Database migration scripts/discovery.sql applied with RLS and server-only grants, status changes atomic.
- ES/EN toggle in shared navigation and new pages, persisted locally. Legacy pages and authored business content may remain Spanish. No external translation service.

## Corrección de tema y accesos rápidos
- Mantener la cabecera y la navegación de marca negras en modo claro y oscuro. Nueva hoja final con tokens emparejados de fondo/texto para controles, selector ES/EN y superficies de contenido.
- Accesos rápidos después del slider: alineación inicial al mismo margen del banner, sin sangría adicional, deslizamiento horizontal; AI y Cerca de mí primero. Corrige los estilos antiguos que podían ocultar el interruptor de tema en escritorio tras incorporar ES/EN.
- Pruebas estáticas de regresión y contraste: `tests/theme-regression.test.mjs`. Requiere QA visual del despliegue cuando se reactive la cuota de Vercel.

## Navegación móvil
- Cabecera global negra exclusiva de móvil/modo app: logo, menú hamburguesa y avatar circular enlazado a /perfil. No modifica la navegación de escritorio ni el botón inferior de perfil.
- Avatar real desde la metadata de Supabase Auth (avatar_url/picture HTTPS), iniciales o icono si no hay foto. Las vistas públicas siguen cacheables: no se introduce lectura de sesión en el layout de servidor.
- Menú modal nativo con secciones, cierre por navegación/Escape, acceso a ajustes del perfil, mensajes/avisos, idioma ES/EN, selector de tema y módulos añadidos. Sin cambiar roles ni autorización.
- Pruebas: `tests/mobile-navigation.test.mjs`; el navegador Chromium local no está instalado por completo y Vercel sigue limitado. Falta validación visual de la aplicación compilada.
