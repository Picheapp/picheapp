# GRATIS2027 · Oferta para el grupo de WhatsApp

- Enlace: `/tarjeta-digital?cupon=GRATIS2027#inscribirme`. Guarda una solicitud en Connect, no un canje.
- Super Admin → Connect → Solicitudes: verifica el negocio contra el grupo fuera de la aplicación. En el buscador escoge el negocio aprobado y su dueño. En Activación manual por negocio, confirma la casilla del grupo y pulsa Aprobar y activar GRATIS2027. No uses Guardar acceso para esta campaña.
- Esta acción concede 365 días, marca propia y dos tarjetas activas. No crea cobro ni modifica cuentas que ya tienen Connect. No se habilita el código en el canje automático.
- Dueño → Connect → Usuario adicional: crea primero la segunda tarjeta; elige la tarjeta y el correo con el que entra el miembro a Pichea. Comparte el enlace de Mi tarjeta. El miembro puede editar el nombre, puesto, teléfono y correo de su tarjeta, y abrir el enlace público cuando el dueño la publique. No se le concede acceso al negocio, el buzón, las citas, el Wallet del dueño ni a pagos.
- Un negocio tiene un usuario adicional a la vez; se puede sustituir o retirar. El acceso del usuario adicional vence automáticamente al terminar el período. El vencimiento de Connect se procesa por el cron existente, sin cobro.

## Publicación y prueba

Aplicar primero `20261225201500_connect_promo_codes.sql` y luego `20261225224000_connect_gratis_group.sql` en el entorno de prueba. En una instalación nueva el código nace desactivado; el segundo archivo bloquea el canje público de este código. Probar con un negocio y dos cuentas de prueba, incluida otra cuenta que no debe ver la tarjeta. No poner datos de negocios o miembros reales en pruebas. No convertir un plan existente en promo ni compartir el enlace como activación instantánea.

Verificación de base de datos local: ejecutar `tests/connect-gratis-group-db-local.mjs` con `PICHEA_PGLITE` apuntando a PGlite instalado en un entorno local de pruebas; no conecta a producción.
