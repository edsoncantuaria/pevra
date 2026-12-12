# Pevra

[Português](README.pt-BR.md) · [Español](README.es.md)

My yard, my rentals. Pevra runs an equipment rental business: a shadow board of the yard (in the yard, booked, out, late, workshop), customers, equipment photos on the board, list and bookings, bookings with period locking, numbered contracts, Pix/card charges in up to 12 installments with partial payments, and returns with inspection and damage charges.

![Yard board](docs/assets/quadro-1440.png)
![Landing](docs/assets/landing-1440.png)

## Running locally

```bash
npm install
npm run build
npx wrangler d1 migrations apply pevra-db --local
npx wrangler dev --local --port 8871
# in another terminal, fictitious demo data:
npm run seed:demo
```

Local demo (fictitious data): `demo@pevra.example` / `demo-pevra-123`.

## Tests

```bash
npm run check
npm test
npm run test:e2e
```

## Configuration and deploy

Stack: Svelte 5 on the front, Hono + Cloudflare Workers + D1 on the back.

1. Create the photo bucket: `npx wrangler r2 bucket create pevra-photos` (binding `PHOTOS` in `wrangler.toml`; locally `wrangler dev --local` simulates R2, and without the binding photo upload returns a clear configuration error).
2. Create the database: `npx wrangler d1 create pevra-db` and paste the `database_id` into `wrangler.toml`.
2. Apply migrations: `npx wrangler d1 migrations apply pevra-db --remote`.
3. Set secrets with `wrangler secret put` (see `.dev.vars.example`): `APP_URL`, one payment provider (`MP_ACCESS_TOKEN` + `MP_WEBHOOK_SECRET` or `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`) and SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) for password recovery.
4. `npm run build && npx wrangler deploy`.

Without a configured provider, online charging returns a clear configuration error; manual payment recording (partial or full) keeps working. Mercado Pago and Stripe webhooks are signature-checked before settling any charge.

## Screenshots

`npm run screenshots` regenerates the captures in `docs/assets/` from the running app with demo data.

Interface controls are custom components in the Pevra identity (picker, masked date field, confirmation dialog, toast, photo button) — no native browser dialogs or pickers.
