# Acceso con Apple y Google

## Configuración

- En Supabase Auth, permite el regreso a `https://picheapp.com/auth/callback` con los parámetros de la aplicación. Usa un proyecto de prueba para otros dominios. La URL de retorno registrada en Google y Apple es la del servicio de Auth de Supabase, `https://<ref>.supabase.co/auth/v1/callback`.
- Para Google, usa el identificador y secreto del mismo cliente OAuth de tipo web. Si aparece `invalid_client` al final del flujo, comprueba el par de credenciales antes de rotarlo.
- Para Apple web, registra un [Services ID asociado a la app](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web), configura el dominio y la URL de retorno, y coloca el Services ID primero en la lista de clientes de Apple en Supabase. Conserva también el identificador nativo de la app firmada. Configura el secreto OAuth del Services ID y renuévalo antes de vencer. Consulta [la guía de Supabase](https://supabase.com/docs/guides/auth/social-login/auth-apple).
- El inicio nativo del build 140 tiene su propio botón en `/entrar`, identificador, secreto y [proceso de revocación](apple-revocation.md). Si el secreto está vencido o corresponde a otro cliente, el servidor puede firmar uno con `APPLE_NATIVE_PRIVATE_KEY`, `APPLE_KEY_ID` y `APPLE_TEAM_ID`. Usa la clave de Sign in with Apple. Mantén todas las claves fuera de Git, del navegador y de las variables públicas.

## Pruebas antes de publicar

1. Ejecuta `node --test tests/*.test.mjs` con Node 24 y `npx next build`.
2. En web, prueba Apple y Google con una cuenta de prueba nueva y una existente. Inicia dos intentos en pestañas distintas y complétalos en orden inverso. Confirma el destino en `/entrar?next=%2Fpanel`, `/negocios` y `/admin/entrar`. Comprueba que los permisos de administración siguen siendo necesarios.
3. Cancela en el proveedor y vuelve a intentarlo. Simula un proveedor desactivado o sin secreto. Deben quedar disponibles los otros métodos y la recuperación por email. La respuesta de inicio fallida no debe cambiar las cookies de verificación.
4. En Capacitor, Google y Apple web en Android abren el navegador del sistema. Las versiones sin enlace de retorno a la app requieren copiar el código de un solo uso y pegarlo en la app original. Comprueba que el código no funciona en otro dispositivo ni por segunda vez. No lo registres ni lo envíes a soporte.
5. En TestFlight, verifica que solo se muestre el botón nativo de Apple en `/entrar`. Prueba cancelar, ocultar el email, volver a entrar y la revocación con cuentas de prueba. El estado listo del servidor por sí solo no comprueba la firma de la app, la configuración del proveedor ni el intercambio con Apple.
