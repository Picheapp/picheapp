# PICHEA 6.5.0 (140): control antes de App Review
- Validar compilación iPhone, primera apertura, Reduce Motion, modo invitado, privacidad, login real y retorno a la app. Verificar iPad y que no se vuelva a recortar el encabezado.
- La bienvenida no fuerza registro, no pide permisos antes de usar una función y no simula consentimiento. Política: https://picheapp.com/privacidad.
- Confirmar cómo se usa Google en el binario real. Si funciona como login de cuenta principal, proporcionar una alternativa que satisfaga la regla 4.8 o resolver la dependencia antes de enviar. No ocultar funciones al revisor.
- Probar en producción con dos cuentas de prueba el reporte, bloqueo y moderación de mensajes, y probar el reporte de contenido público. No asumir que parches en ramas están activos.
- Probar la solicitud de eliminación con una cuenta desechable y confirmar el proceso real, plazos y aviso de finalización. Preparar instrucciones y credenciales de prueba en los campos privados de App Review cuando correspondan.
- Comparar los datos realmente recogidos por servicios y SDK con App Privacy; ATT se usa solo si hay tracking según Apple, no por defecto. Verificar cualquier compra digital por separado antes de habilitarla.
- No reenviar 138 ni 139. No subir 140 a App Review hasta completar verificaciones aplicables y confirmar el envío.
