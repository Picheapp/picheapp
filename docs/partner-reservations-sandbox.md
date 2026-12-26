# Reservas para socios — entorno de prueba

## Vista de marca blanca

- `/prueba-reservas/patio-borincano` y `/prueba-reservas/brisa-del-muelle` enseñan dos marcas ficticias con identidades distintas. Son aptas para una ventana o un iframe **del mismo origen** en Preview. En producción devuelven 404.
- El widget no carga menús, rastreadores ni otros recursos del sitio. Su motor de ejemplo confirma y cancela en la memoria de esa página. Al recargar se pierde todo; no comparte inventario con otras pestañas, el API ni ningún negocio. No se piden datos personales.
- No comparte sesión de Pichea ni expone claves de API. No se deben relajar los límites para habilitar un iframe de terceros hasta tener dominios de socios aprobados en cada negocio.

## API de prueba en localhost

Usa un Next de desarrollo con `--hostname 127.0.0.1`. Requiere `PICHEA_PARTNER_SANDBOX=1` y una lista JSON local en `PICHEA_PARTNER_SANDBOX_CREDENTIALS`. Cada entrada contiene `token`, `restaurant` y `write` (booleano). Genera tokens aleatorios nuevos con prefijo `pichea_test_` y al menos 36 caracteres aleatorios URL-safe. Nunca uses una clave real ni configures esta variable en Vercel. Los restaurantes admitidos son `patio-borincano` y `brisa-del-muelle`.

Base: `/api/partner/v1/{restaurant}`. Envía `Authorization: Bearer <token de laboratorio>`. Devuelve `environment: "sandbox"` y `Cache-Control: no-store`. Las rutas no se habilitan en el preview alojado o en producción.

| Método | Ruta | Contrato |
| --- | --- | --- |
| GET | `/availability?date=AAAA-MM-DD&party=2` | Horas disponibles de prueba dentro de los próximos 7 días según Puerto Rico. |
| POST | `/reservations` | `Content-Type: application/json`, `Idempotency-Key` de 8 a 120 caracteres, cuerpo `{"date":"AAAA-MM-DD","time":"18:00","party":2}`. Requiere permiso de escritura. |
| DELETE | `/reservations/{id}` | Cancela una reserva del mismo restaurante; repetir la cancelación no duplica efectos. Requiere permiso de escritura. |

Creación responde 201; reintento con la misma clave y datos, 200 con la respuesta original; falta de cupo o cambio de datos con la misma clave, 409. Credenciales inválidas, 401; permisos de escritura insuficientes, 403. Un restaurante no puede ver ni alterar recursos de otro.

Los endpoints comparten un inventario ficticio **en un solo proceso**, separado del inventario del widget. El check y la asignación son síncronos en ese proceso; el almacenamiento se reinicia junto al proceso. No es seguro para tráfico con varias instancias ni acepta reservas de clientes. Nunca se toca la base de datos, Stripe o el sistema de confirmaciones de Pichea.

## Requisitos antes de uso con restaurantes

Un solo inventario compartido y transaccional por sucursal para las reservas de Pichea, el widget y las llamadas de socios; idempotencia persistente y bloqueo de conflictos; respeto a «Acepta reservas» y a horarios, capacidad y bloqueos del negocio en cada operación; identidad y permiso por socio y sucursal, rotación y revocación, límites y auditoría; branding administrable; autorización por origen para iframe; protección de datos de clientes; pruebas de concurrencia y privacidad con base aislada. No activar hasta completar y aprobar estas validaciones. No se incluye ninguna migración para producción.
