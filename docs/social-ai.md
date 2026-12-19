# Pichea Social AI — código propio
Módulo de Next.js/Supabase integrado en /admin/social-ai. No depende de Upload-Post.
El repositorio es privado; no se ha cambiado su licencia ni visibilidad.

## Activación
1. Revisar este PR y verificar el build de Next.js. La migración aditiva está en scripts/social-ai.sql y la carga scripts/migrate.mjs cuando hay conexión Postgres; si no, un administrador debe aplicarla una vez en Supabase. Ninguna fila editorial es pública.
2. En Vercel, configurar **solo como variables privadas de servidor**:
   - PICHEA_IMAGE_API_KEY: API key de OpenAI con acceso a gpt-image-1-mini (consumo facturable). También se acepta OPENAI_API_KEY.
   - PICHEA_IG_ACCESS_TOKEN: token de una app propia en Meta, autorizado por el titular de @pichea.pr a publicar contenido de la cuenta profesional. No pegarlo en chats, código ni logs.
   - PICHEA_IG_ACCOUNT_ID: ID numérico de la cuenta profesional exacta.
   - CRON_SECRET: secreto aleatorio para el cron; usar el valor configurado en Vercel si ya existe.
   - PICHEA_SOCIAL_AUTOMATION=1 habilita búsquedas automáticas y generación de portadas.
   - PICHEA_SOCIAL_AUTO_PUBLISH=1 permite publicar en Instagram artículos ya aprobados en la web, con dos fuentes coincidentes y no sensibles.
   El texto reutiliza Vercel AI Gateway del proyecto (OIDC o AI_GATEWAY_API_KEY). El sistema falla de forma segura si falta una clave.
3. En Meta Developers crear app propia, habilitar gestión de contenido de Instagram, autorizar la cuenta profesional usando el login oficial, obtener token e ID con permisos instagram_basic e instagram_content_publish (y permisos de página/portfolio que Meta requiera según su flujo). Mantener el token válido y rotarlo antes de expirar. La API usa Graph Facebook v27.0; no se almacena el token en el navegador ni en Supabase. El botón Verificar @pichea.pr comprueba la identidad antes de publicar. Documentación: https://developers.facebook.com/docs/instagram-platform/
4. En /admin/social-ai pulsar Buscar noticias con IA; seleccionar una noticia, Crear imágenes, revisar los hechos, las dos imágenes y el texto; Aprobar y publicar en Pichea; Publicar en Instagram. Confirmar el Meta ID y la publicación visible. No activar publicación automática antes de la prueba real. Si el estado es needs_review o publishing sin confirmación, comprobar Meta y el registro del contenedor antes de cualquier reintento.
5. Para el cron, ejecutar GET /api/cron/social-ai con Authorization: Bearer CRON_SECRET; configura ejecución a las 10:00 UTC (06:00 Puerto Rico) y cada dos horas mediante Vercel Cron en un plan compatible o un programador de confianza. La entrada diaria existente se añadió a vercel.json; los otros cron se mantienen. El proceso prepara hasta cinco borradores por búsqueda, una portada doble por turno y despacha hasta un artículo previamente aprobado por turno. Para llegar a 10 publicaciones diarias, programar diez turnos, verificar cuota de Meta y coste de imágenes. No ejecutar simultáneamente el sistema anterior de publicación automática sobre los mismos artículos.
6. Fuentes RSS pueden fallar o variar: el panel reporta indisponibilidad. No se eluden paywalls. Se usan solo metadatos de artículos recién publicados; la IA no inventa fuentes. Verificar fuentes y confirmar imágenes editoriales, que no son fotos documentales. No copiar artículos, imágenes o diseños de otros medios.

## Tests
`node --test tests/social-ai.test.mjs` (Node >=22.18)
`npx next build` para revisar tipos y compilación.
Los tests cubren deduplicación, datos recientes, validación de borradores, identificación de cuenta, cuota y publicación Meta simulada. No son una prueba real en Meta ni una garantía de aprobación del app.

## Operación
Los contenidos anteriores de Pichea permanecen intactos. La cola se guarda en social_ai_jobs, protegida por RLS y acceso exclusivo de service_role. Las portadas JPEG se almacenan en el bucket público pichea-editorial; no se conceden permisos públicos de escritura. Una decisión editorial por artículo es intencional: humano aprueba imágenes y hechos; no se publican acusaciones o sucesos delicados sin revisión. Los estados ambiguos no se reintentan automáticamente. El objetivo de 300 posts/mes requiere revisar frecuencia, presupuesto y calidad, no un pago por publicación a terceros.
