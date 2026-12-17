# Solicitudes de eliminación de cuentas de PICHEA

## App y web
- La URL pública debe ser https://picheapp.com/privacidad#eliminar-cuenta. La ruta antigua /my-profile/ redirige al mismo lugar.
- Desde Perfil → Ajustes → Eliminar mi cuenta de PICHEA, la cuenta autenticada puede presentar una solicitud. No se elimina nada al navegar, pulsar atrás o enviar sin confirmación.
- La solicitud se registra con el identificador validado por el servidor. No es una eliminación inmediata. Quien no pueda entrar tiene la opción de correo en el enlace público.
- No declarar que el flujo de Apple está listo hasta completar uno de extremo a extremo con una cuenta ficticia y avisar al solicitante al concluir el borrado.

## Operaciones
1. Asignar un responsable para revisar Auditoría y el correo de soporte. Filtrar por `privacy.request.delete` y agrupar solicitudes repetidas por la cuenta. Validar solo correo o correo alternativo con una confirmación segura si no hay sesión verificada. No pedir contraseñas ni enviar identificadores en canales públicos.
2. Acordar e informar un plazo realista. Antes de borrar, inventariar los registros y archivos asociados: perfil, mensajes, listados y otros aportes, reservas, pagos y proveedores externos. Confirmar con el responsable de privacidad qué registros se deben conservar, por qué y por cuánto tiempo. Confirmar aparte qué ocurre con reservas o cobros pendientes.
3. Ejecutar el proceso solo para la cuenta confirmada. En Supabase, revisar archivos propiedad de esa cuenta y sesiones además del usuario Auth; no suponer que eliminar Auth produce el borrado integral. Verificar datos, archivos y accesos con una cuenta ficticia primero.
4. Confirmar por un canal privado al solicitante después de verificar el resultado. No confundir una entrada de auditoría o alerta interna con la eliminación terminada.
