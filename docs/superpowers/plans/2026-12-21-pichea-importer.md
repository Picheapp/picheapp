# Importador web de Pichea
Base: despliegue de producción verificado. No se cambia el directorio público ni se publican fichas durante las pruebas.
1. Separar Google como consulta no persistente, reducir campos y conservar el control de cuota.
2. Extraer datos de sitios oficiales por URL HTTPS, con límites, procedencia, fotos optativas y revisión manual. Nunca copiar datos históricos exclusivos de Google.
3. Usar el Gateway existente para sugerencias de Claude/GPT y separar sus resultados de los datos constatados.
4. Mejorar el flujo administrador y reportar conteos de búsquedas y pendientes, errores y ubicaciones con coordenadas propias.
5. Verificar pruebas de aislamiento de fuentes, tipos, build y pantallas de escritorio y móvil antes de cualquier despliegue.
