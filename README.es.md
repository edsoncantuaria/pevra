# Pevra

[Português](README.pt-BR.md) · [English](README.md)

Galpón y alquileres. Pevra es el sistema de un alquiler de equipos: tablero de sombras del galpón (en el galpón, reservado, afuera, atrasado, taller), clientes, reservas con bloqueo de período, contrato numerado, cobro con Pix/tarjeta en hasta 12 cuotas y pago parcial, y devolución con inspección y daño.

Identidad visual: la landing es la pared del galpón en verde profundo (#27451F) con el tablero de sombras — silueta llena en casa, contorno vacío en el color del estado cuando está afuera — en tipografía Encode Sans; tocar una silueta abre la ficha corta con diaria, garantía y período bloqueado (datos ficticios), y el botón de demostración muestra al equipo soltándose de la pared en el retiro y encajando de vuelta en la devolución. En el celular, la navegación de la landing es un plano simplificado al pie de la pantalla. En la app con sesión iniciada, la lateral (y la barra inferior en el celular) es la pared verde con marcador amarillo en el ítem activo; el amarillo queda reservado a la acción y el foco.

![Tablero del galpón](docs/assets/quadro-1440.png)
![Landing](docs/assets/landing-1440.png)

## Ejecutar local

```bash
npm install
npm run build
npx wrangler d1 migrations apply pevra-db --local
npx wrangler dev --local --port 8871
# en otra terminal, datos ficticios de demostración:
npm run seed:demo
```

Demo local (datos ficticios): `demo@pevra.example` / `demo-pevra-123`.

## Pruebas

```bash
npm run check
npm test
npm run test:e2e
```

## Configuración y despliegue

Stack: Svelte 5 en el front, Hono + Cloudflare Workers + D1 en el back.

1. Cree la base: `npx wrangler d1 create pevra-db` y pegue el `database_id` en `wrangler.toml`.
2. Aplique las migraciones: `npx wrangler d1 migrations apply pevra-db --remote`.
3. Defina los secretos con `wrangler secret put` (vea `.dev.vars.example`): `APP_URL`, un proveedor de pago (`MP_ACCESS_TOKEN` + `MP_WEBHOOK_SECRET` o `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`) y SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) para recuperar la contraseña.
4. `npm run build && npx wrangler deploy`.

Sin proveedor configurado, el cobro en línea responde un error claro de configuración; el registro manual de pago (parcial o total) sigue funcionando. Los webhooks de Mercado Pago y Stripe se validan por firma antes de liquidar cualquier cobro.

## Capturas

`npm run screenshots` regenera las capturas en `docs/assets/` desde la app en ejecución con la demo.
Fotos de los equipos: subida JPG/PNG/WebP hasta 5 MB en el registro/edición, guardadas en R2 por el binding `PHOTOS` (bucket `pevra-photos`; en local, `wrangler dev --local` simula R2 y, sin el binding, la subida responde un error claro de configuración). La foto aparece en el tablero, en la lista y en la reserva; sin foto, queda la silueta.

Los controles de la interfaz son componentes propios en la identidad Pevra (selector, fecha con máscara, confirmación, aviso y botón de foto) — nada de diálogos ni selectores nativos del navegador.
