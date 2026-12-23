# Pichea Social AI — código propio
Módulo de Next.js/Supabase integrado en /admin/social-ai. No depende de Upload-Post.
El repositorio es privado; no se ha cambiado su licencia ni visibilidad.

## Activación
1. Revisar este PR y verificar el build de Next.js. La migración aditiva está en scripts/social-ai.sql y la carga scripts/migrate.mjs cuando hay conexión Postgres; si no, un administrador debe aplicarla una vez en Supabase. Ninguna fila editorial es pública.
2. En Vercel, configurar **solo como variables privadas de servidor**:
   - PICHEA_IMAGE_API_KEY: API key de OpenAI con acceso a gpt-image-1-mini (consumo facturable). También se acepta OPENAI_API_KEY.
   - PICHEA_IG_ACCESS_TOKEN: token de integración empresarial que emite el panel de Unified Login para @pichea.pr. No pegarlo en chats, código ni logs.
   - PICHEA_IG_ACCOUNT_ID: ID numérico de @pichea.pr que muestra Generate access tokens en el panel de Meta; no usar el ID de la app ni de una página de Facebook.
   - CRON_SECRET: secreto aleatorio para el cron; usar el valor configurado en Vercel si ya existe.
   - PICHEA_SOCIAL_AUTOMATION=1 habilita búsquedas automáticas y generación de portadas.
   - PICHEA_SOCIAL_AUTO_PUBLISH=1 permite publicar automáticamente artículos de bajo riesgo con dos fuentes coincidentes, tras una segunda revisión independiente de hechos y ambas imágenes con IA; luego los publica en Instagram. Los temas sensibles o sin corroboración permanecen para aprobación humana.
   El texto reutiliza Vercel AI Gateway del proyecto (OIDC o AI_GATEWAY_API_KEY). El sistema falla de forma segura si falta una clave.
3. En Meta Developers, abrir **Pichea Social AI → Instagram API → API setup with Unified Login → Generate access tokens**. Autorizar exclusivamente @pichea.pr y los permisos para perfil, publicaciones y creación de contenido. Las solicitudes de esta integración van a `graph.facebook.com/v27.0` con el token en el encabezado Authorization; no usar tokens de Instagram Login clásico ni dar acceso a mensajes o anuncios. **Verificar @pichea.pr** consulta `/{id}?fields=id,username` y coteja ambos campos antes de permitir publicar. Una prueba de identidad no publica ni demuestra que un JPEG específico vaya a ser aceptado. [Documentación de Meta: Unified Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/).
4. En /admin/social-ai pulsar Buscar noticias con IA; seleccionar una noticia, Crear imágenes, revisar los hechos, las dos imágenes y el texto; Aprobar y publicar en Pichea; Publicar en Instagram. La imagen debe ser un JPEG descargable por Meta mediante una URL HTTPS pública. Confirmar el Meta ID y la publicación visible. No activar publicación automática antes de la prueba real. Si el estado es needs_review o publishing sin confirmación, comprobar Meta y el registro del contenedor antes de cualquier reintento.
5. Para el cron, ejecutar GET /api/cron/social-ai con Authorization: Bearer CRON_SECRET; configura ejecución a las 10:00 UTC (06:00 Puerto Rico) y cada dos horas mediante Vercel Cron en un plan compatible o un programador de confianza. La entrada diaria existente se añadió a vercel.json; los otros cron se mantienen. El panel prepara hasta cinco borradores por búsqueda manual; cada turno programado prepara hasta un borrador, una portada doble y despacha hasta un artículo previamente aprobado o aprobado por el filtro independiente de IA por turno. Para llegar a 10 publicaciones diarias, programar diez turnos, verificar cuota de Meta y coste de imágenes. No ejecutar simultáneamente el sistema anterior de publicación automática sobre los mismos artículos.
6. Fuentes RSS pueden fallar o variar: el panel reporta indisponibilidad. No se eluden paywalls. Se usan solo metadatos de artículos recién publicados; la IA no inventa fuentes. Verificar fuentes y confirmar imágenes editoriales, que no son fotos documentales. No copiar artículos, imágenes o diseños de otros medios.

## Tests
`node --test tests/social-ai.test.mjs` (Node >=22.18)
`npx next build` para revisar tipos y compilación.
Los tests cubren deduplicación, datos recientes, validación de borradores, identificación de cuenta, cuota y publicación Meta simulada. No son una prueba real en Meta ni una garantía de aprobación del app.

## Operación
Los contenidos anteriores de Pichea permanecen intactos. La cola se guarda en social_ai_jobs, protegida por RLS y acceso exclusivo de service_role. Las portadas JPEG se almacenan en el bucket público pichea-editorial; no se conceden permisos públicos de escritura. El modo inicial requiere aprobación humana. El modo automático opt-in utiliza una segunda revisión multimodal de hechos e imágenes, y requiere dos fuentes del mismo hecho. Las acusaciones, sucesos delicados y noticias sin corroboración se mantienen para revisión humana. La IA puede equivocarse: supervisar artículos publicados y desactivar el modo automático ante problemas. Los estados ambiguos no se reintentan automáticamente. El objetivo de 300 posts/mes requiere revisar frecuencia, presupuesto y calidad, no un pago por publicación a terceros.

### Salida editorial coordinada
- El administrador revisa fuentes, licencias, texto y las dos portadas antes de pulsar **Publicar en web e Instagram**. El botón trabaja con imágenes editoriales distintas: web 1200 × 675, Instagram 1080 × 1350. Los borradores con portadas ya preparadas no necesitan una clave de generación.
- La web queda privada mientras Meta procesa la imagen. Tras obtener y guardar el ID real del post de Instagram, la misma acción hace pública la nota web. La publicación en dos servicios no es atómica: si la web falla tras el recibo, **Completar solo la web** termina la salida sin enviar un segundo post a Meta.
- Si no hay recibo firme, revisa el contenedor/Instagram. No se reenvía automáticamente una operación ambigua ni se libera otra salida pendiente. Se mantiene el horario de 5 a. m. a 10 p. m. AST y una hora entre noticias.
- La función programada previa no se activó ni se cambió. Las pruebas son simuladas y no envían publicaciones a Meta.

El panel distingue la noticia web aprobada del recibo de Instagram. «Abrir en Instagram» consulta el enlace oficial en Meta sin publicar. «Verificar portadas sin publicar» comprueba los dos JPEG y señala el canal con el problema. Opcionalmente registra `PICHEA_IG_TOKEN_EXPIRES_AT` (fecha y hora ISO 8601 con zona) al configurar o renovar una credencial con vencimiento conocido. El panel avisa durante los últimos siete días; esta fecha es informativa y no sustituye verificar la conexión con Meta.
