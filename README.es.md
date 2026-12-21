# Pevra

[Português](README.pt-BR.md) · [English](README.md)

Alquiler de equipos sin choques de período. Pevra gestiona la operación de un patio de alquiler: tablero de disponibilidad por día (disponible, reservado, afuera, atrasado, taller), catálogo de equipos con foto en R2, clientes con validación de CPF/CNPJ, reservas con bloqueo de solapamiento y reprogramación, contrato numerado (`PV-AAAAMM-XXXXXX`), garantía, cobro por Pix/tarjeta en hasta 12 cuotas con pago parcial y recibo numerado (`RC-AAAAMM-XXXXXX`), cancelación preservando lo pagado para reembolso, devolución anticipada o en plazo con inspección y descuento por daño en la garantía, taller, reportes por período y exportación CSV/JSON.

## Pantallas

![Landing](docs/assets/landing-1440.png)
![Tablero de disponibilidad](docs/assets/sistema-1440.png)
![Detalle del alquiler](docs/assets/locacao-detalhe-1440.png)
![Contrato](docs/assets/contrato-1440.png)
![Reportes](docs/assets/relatorio-1440.png)
![Tablero en móvil](docs/assets/sistema-390.png)

## Identidad visual y controles

Patio y ficha de retiro: fondo concreto frío (`#E9E7E2`), superficies claras (`#FBFAF7`), barra lateral grafito cálido (`#2A2620`) plegable a columna de solo íconos con estado persistido y barra inferior de 5 destinos en móvil, acento amarillo-obra contenido (`#E3B226` / `#8A6508`), tipografía Saira Semi Condensed 500/600 + Karla 400/500/600 embebida vía `@fontsource` e íconos `lucide-static` (marca `Forklift`). Todos los controles (combobox, calendario de período con días bloqueados, radio segmentado, casilla, selector de foto, modal/drawer, menú, toast, tooltip y confirmación) son componentes propios — sin diálogos ni selectores nativos del navegador. Disponible en portugués (Brasil), inglés y español mediante banderas embebidas.

## Límites honestos

- **Cobro en línea:** Mercado Pago y Stripe requieren variables de entorno (`MP_ACCESS_TOKEN` / `STRIPE_SECRET_KEY`). Sin claves, el cobro en línea devuelve un error visible de configuración (`503`) y el registro manual (parcial o total) sigue funcionando. Los webhooks validan firma e idempotencia por `(provider, provider_ref)`.
- **Recuperación de contraseña:** requiere SMTP configurado (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`); sin configuración devuelve `503`.
- **Fotos de equipos:** almacenadas en Cloudflare R2 mediante el binding `PHOTOS` (JPG/PNG/WebP hasta 5 MB, verificados por firma de bytes). Sin el binding, la subida devuelve `503`.
- **Alquiler por equipo:** cada alquiler cubre un equipo; la conclusión parcial funciona como devolución anticipada con ajuste proporcional de diarias y garantía.
- **Datos de demostración:** se cargan solo bajo demanda (`npm run seed:demo`), nunca por defecto en producción.

## Ejecutar local

```bash
npm install
npm run build
npx wrangler d1 migrations apply pevra-db --local
npx wrangler dev --local --port 8871
# opcional, en otra terminal, datos ficticios de demostración:
npm run seed:demo
```

Cuenta de demostración local opcional (datos ficticios): `demo@pevra.example` / `demo-pevra-123`.

## Entorno y producción

Stack: Svelte 5 + Vite en el frontend; Hono + Cloudflare Workers + D1 + R2 en el backend.

1. Cree la base D1: `npx wrangler d1 create pevra-db` y coloque el `database_id` en `wrangler.toml`.
2. Aplique las migraciones remotas: `npx wrangler d1 migrations apply pevra-db --remote`.
3. Cree el bucket R2: `npx wrangler r2 bucket create pevra-photos` (binding `PHOTOS`).
4. Configure los secretos con `wrangler secret put` (modelo en `.dev.vars.example`):
   - `APP_URL` — origen público HTTPS (las cookies de sesión aplican `Secure` automáticamente en HTTPS).
   - `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` — checkout y webhook firmado de Mercado Pago.
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — checkout y webhook firmado de Stripe.
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` — correo de restablecimiento de contraseña.
5. Compile y despliegue: `npm run build && npx wrangler deploy`.

## Validación

```bash
npm run format:check
npm run check
npm test
npm run build
npm run test:e2e
```

`npm run screenshots` regenera las capturas desde la aplicación local con datos de demostración.

## Ecosistema

Pevra funciona de forma independiente. Cuando se usa junto con otros sistemas de la misma suite, los puntos naturales de conexión son: emisión de cobro Pix (Iltro), conversión de lead de CRM en cliente (Ostiva), entrega de webhooks firmados e idempotentes (Nuncia) y vista unificada (Gralo).

## Crédito de la foto

Foto principal de la landing (`public/img/hero-1400.jpg`, `public/img/hero-720.jpg`): *"Case mini excavator - Arlington, MA.jpg"*, de Daderot, Wikimedia Commons, licencia **CC0 1.0** dominio público (`https://commons.wikimedia.org/wiki/File:Case_mini_excavator_-_Arlington,_MA.jpg`), recortada y recomprimida localmente con `scripts/prepare-photo.mjs`.
