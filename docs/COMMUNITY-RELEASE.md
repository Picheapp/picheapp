# Pichea — Comunidad y descubrimiento

## Incluido
- Navegación de secciones en el perfil comercial, portada ajustada para web y móvil, tarjetas y estados claros.
- Filtro sobre las características declaradas del negocio: estacionamiento, mascotas, terraza, accesibilidad, ATH Móvil, Wi-Fi, etc. No se infieren datos.
- Acceso a solicitudes de cotización existentes, prellenado para categorías compatibles.
- Preguntas públicas respondidas por comerciantes (pendientes privadas); reportes de clientes y moderación administrativa.
- Votos útiles únicos y posibilidad de deshacer; reseñas con indicación de reserva registrada cuando hay una reserva confirmada con check-in previo.
- Un adjunto de foto o MP4 de hasta 3 MB por reseña; subida privada y aprobación manual antes de publicación. Enlaces firmados de 5 minutos. No hay análisis automático de malware o de contenido.
- Colecciones privadas, visitas personales por fecha de Puerto Rico, perfil comunitario público exclusivamente con consentimiento, opción seguir/dejar de seguir, y página de actividad.
- Lista de espera que el dueño habilita, pausa, avisa, atiende o cancela; turno y aviso en Pichea para el cliente. No estima tiempos ni envía SMS / WhatsApp.

## Activación
Ejecutar `scripts/community.sql` una vez mediante Supabase con un rol de migración. `scripts/migrate.mjs` también lo ejecuta de forma idempotente si se llama explícitamente. No se insertan ejemplos ni se reemplazan negocios existentes. Los módulos se ocultan o muestran indisponibilidad si la migración no está aplicada.
Las tablas nuevas tienen RLS y solo service_role tiene acceso; las acciones del servidor validan sesión/propiedad. Las subidas de reseñas permanecen en el bucket privado `pichea-review-media`. Los archivos ocultos dejan de aparecer inmediatamente y sus enlaces anteriores vencen en cinco minutos.

## QA antes de activar producción
1. Probar usuario anónimo, propietario, segundo usuario autenticado y administrador: no permitir acceso cruzado a colecciones, visitas, perfiles desactivados, turnos y preguntas pendientes.
2. Crear una pregunta, contestar desde el panel, reportar y moderar desde admin; probar otro usuario.
3. Guardar en lista propia, quitar lugar, eliminar colección, registrar visita y eliminar historial.
4. Activar perfil, seguir/dejar de seguir y desactivar; revisar que no se publiquen correo, teléfono ni ubicaciones privadas.
5. Registrar reserva, comprobar check-in, reseñar, votar con cuenta distinta; verificar que editar una reseña oculta no la publique.
6. Subir JPG/PNG/WebP/MP4 real, comprobar que solo aparece después de aprobación, quitar archivo. Revisar archivos huérfanos cuando se elimina un listing o una cuenta desde instrumentos administrativos externos.
7. Activar lista de espera; confirmar turno único activo por persona y negocio, aviso, cancelar y transición atendido.
8. Comprobar escritorio y móvil, tema oscuro, búsqueda con filtros y volver atrás.

## Siguientes módulos (no incluidos en esta entrega)
- Feed social y publicaciones propias, recompensas comerciales/redención entre comercios, embajadores/Elite con reglas y moderación.
- Gestión visual de plano de mesas, capacidad por zona, ETA de espera, CRM de huéspedes con consentimiento.
- Recepción telefónica IA, mensajes SMS/WhatsApp de turnos y cotizaciones: requieren integración/configuración y costes.
- Detección automática antifraude avanzada, clasificación de medios y limpieza de archivos huérfanos programada.
- Portafolio de trabajos con categorías, disponibilidad real hoy y filtros combinables de múltiples comodidades.
- IA para itinerarios con disponibilidad de terceros confirmada, radar en tiempo real, personalización y recomendaciones sociales.
- Los módulos existentes (Task/Quotes, comparador, anuncios, dashboard, recursos/mesas, reservas, puntos/niveles, favoritos, Pichea AI) se conservan.

## Actualización fase 2
Los módulos de feed, Elite, recompensas, plano operativo, CRM, señales de reseñas, y portafolio se implementaron en la fase 2. Véase [OPERATIONS-RELEASE.md](OPERATIONS-RELEASE.md) para límites y pruebas pendientes.

Recepción virtual con IA: pospuesta por decisión del titular.
