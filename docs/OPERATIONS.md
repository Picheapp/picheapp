# PICHEA — Centro de operaciones (fase 1)

## Rutas
- `/admin/operaciones`: solo administrador/sistema. Catálogo, calidad geográfica, reservas, pedidos, pagos, usuarios, moderación y accesos por módulo.
- `/panel/estadisticas`: usuario autenticado, con fichas propias o de equipo demostrado. No incluye finanzas globales.
- `/api/operations/export?scope=admin|merchant&days=7|30|90`: exportación CSV de las mismas métricas calculadas en servidor. No exporta información personal de clientes.

No requiere nuevas tablas ni migración. La UI reutiliza rutas existentes para gestión de disponibilidad, tienda, reservas, eventos, facturación, anuncios y moderación. No es un reemplazo de los flujos de negocio.

## Datos y definiciones
- Períodos calculados en America/Puerto_Rico (UTC−04) e incluyen el día actual.
- Catálogo: fichas aprobadas. Visitas y clics son acumulados, no visitantes únicos. No se infieren conversiones.
- Reservas/pedidos nuevos cuentan por fecha de creación; pendientes muestran el total histórico. Una reserva no equivale a una compra.
- Pagos: valor bruto USD de filas con estado paid en el período. No es ingreso neto, comisión ni saldo de Stripe; no se restan comisiones o reembolsos sin conciliación.
- Panel comercial: los campos paid de reservas y pedidos son marcaciones del sistema, no liquidación comprobada.
- Coordenadas: límite rectangular de Puerto Rico, no certificación de dirección exacta. Sin coincidencia válida no se inventa un punto; se muestra aproximación por municipio si existe.
- Las filas se consultan en páginas con orden estable. Los errores muestran un estado de error y no una cifra ficticia cero. Límites deliberados: informe por tabla hasta 50,000 filas por segmento; catálogo público hasta 10,000 en esta fase. Para mayor volumen, usar agregación SQL, índices de búsqueda, caché de consultas y métricas diarias.

## Validaciones de lanzamiento
- `node --experimental-strip-types --test tests/operations.test.mts` (Node 22+).
- `npx tsc --noEmit --incremental false`
- `npx next build` sin ejecutar la migración automática.
- Staging: verificar una cuenta de administrador, una de comercio, miembro de equipo, usuario normal y sin sesión; el CSV debe aplicar las mismas restricciones.
- Reconciliar métricas con consultas agregadas en una copia de Supabase. Validar 360/390/768/1440 px, tema oscuro, accesibilidad y flujo completo del catálogo/edición.
- No publicar solo con base en la compilación; aprobar una preview controlada. No ejecutar build automático de migración con credenciales de producción en preview.

## Siguiente fase (pendiente de validar)
1. Reservas y alquileres: operación atómica para disponibilidad por recurso/slot/rango con bloqueo y políticas de cancelación. No confirmar reservas que se cruzan.
2. Mesas: capacidad por mesa, turnos, walk-ins, lista de espera y floor plan, reportes de ocupación.
3. Servicios: empleados, duraciones, agenda, buffers, zonas, cotizaciones y cambios de cita.
4. Inventario de tienda: decrementar/alimentar stock de modo transaccional, catálogo de variantes, impuestos, envío y estados de cumplimiento. Un pedido entregado no necesariamente está liquidado.
5. Eventos/QR: bloquear capacidad atómicamente, códigos de un solo uso; distinguir entradas gratuitas y pagadas.
6. Pagos: verificar rama desplegada y webhook firmado, idempotencia, conciliación USD, devoluciones, comisiones y pagos a vendedores. Separar pruebas test/live. No habilitar cargos nuevos sin QA.
7. Analytics: eventos con consentimiento, agregación por plataforma/negocio, conversión, cohortes, comparativos, reportes descargables y alertas. No reconstruir históricos inexistentes.
8. Roles y seguridad: revisar todas las políticas RLS, datos públicos, importaciones externas, límites de velocidad, audit log, backups, aislamiento de comercios, SSRF y recuperación.
9. Integraciones: verificar operación en Puerto Rico, términos y autorización comercial por aliado. No etiquetar candidatos como conectados.

## Alcance de ramas
El despliegue observado en Vercel correspondía a un commit de `codex/responsive-business-preview`, distinto de `pichea-app-v2` (rama declarada de producción por AGENTS.md del despliegue). Este incremento usa la rama declarada como base de revisión; reconciliar ambas antes de cualquier publicación. No combinar ni reemplazar automáticamente cambios de otra rama.
