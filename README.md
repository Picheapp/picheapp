# Pichea App 2.0

El directorio y marketplace de Puerto Rico. Next.js 15 + React 19 + TypeScript.

- Diseño de **app** en todas las pantallas: en el teléfono ocupa toda la pantalla; en computadora se ve la misma app centrada.
- Instalable como app (PWA): manifest + íconos en `/pwa-icon/[size]`.
- Datos de ejemplo en `lib/data.ts` (luego: PostgreSQL + Prisma).
- Número de WhatsApp de "Publicar" en `lib/config.ts`.

## Pantallas
`/` Inicio · `/explorar` Categorías · `/explorar/[slug]` Lista · `/negocio/[id]` Perfil + reserva · `/buscar` · `/market` · `/publicar` · `/perfil`

## Correr local
```
npm install
npm run dev
```

## Pagos con Stripe

Los planes, anuncios, boletos y pedidos usan Stripe Checkout cuando `STRIPE_SECRET_KEY` está configurada. La aplicación confirma las compras en el webhook del servidor; la página de éxito también comprueba la sesión como respaldo.

1. Configura `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET` como variables privadas en Vercel. No uses el prefijo `NEXT_PUBLIC_`.
2. En Stripe Workbench, registra `https://<dominio-de-produccion>/api/stripe/webhook` como destino de eventos de tipo Snapshot.
3. Activa `checkout.session.completed` y `checkout.session.async_payment_succeeded`.
4. Copia el secreto `whsec_...` de ese endpoint a `STRIPE_WEBHOOK_SECRET` y despliega de nuevo.

El webhook valida `Stripe-Signature` sobre el cuerpo sin modificar. Los pagos confirmados pasan por una función SQL transaccional e idempotente. Para desarrollo, `stripe listen --forward-to localhost:3000/api/stripe/webhook` reenvía eventos y muestra el secreto de firma local.

