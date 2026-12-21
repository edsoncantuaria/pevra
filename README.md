# Pevra

[Português](README.pt-BR.md) · [Español](README.es.md)

Equipment rental operations without period clashes. Pevra manages an equipment rental yard: daily availability board (available, booked, out, late, workshop), equipment catalog with R2 photos, customer registry with CPF/CNPJ validation, bookings with overlap locking and rescheduling, numbered contracts (`PV-YYYYMM-XXXXXX`), security deposits, Pix/card charges up to 12 installments with partial payments and numbered receipts (`RC-YYYYMM-XXXXXX`), cancellations preserving paid amounts for refund tracking, early or scheduled returns with inspection and damage deduction, workshop status, period reports, and CSV/JSON exports.

## Screens

![Landing](docs/assets/landing-1440.png)
![Availability board](docs/assets/sistema-1440.png)
![Rental detail](docs/assets/locacao-detalhe-1440.png)
![Contract](docs/assets/contrato-1440.png)
![Reports](docs/assets/relatorio-1440.png)
![Mobile board](docs/assets/sistema-390.png)

## Visual identity and controls

Yard and pickup sheet: cold concrete workspace (`#E9E7E2`), light card surfaces (`#FBFAF7`), collapsible warm-graphite sidebar (`#2A2620`) switching to an icon-only rail with persisted state and a 5-destination mobile bottom bar, restrained work-yellow accent (`#E3B226` / `#8A6508`), Saira Semi Condensed 500/600 + Karla 400/500/600 self-hosted via `@fontsource`, and `lucide-static` icons (`Forklift` brand mark). Interface controls (combobox, date-range calendar with blocked days, segmented radio, checkbox, file picker, modal/drawer, menu, toast, tooltip, confirmation dialog) are custom components — no native browser pickers or dialogs. Available in Portuguese (Brazil), English, and Spanish via embedded flag icons.

## Honest limits

- **Online payments:** Mercado Pago and Stripe checkouts require configured environment secrets (`MP_ACCESS_TOKEN` / `STRIPE_SECRET_KEY`). Without keys, online checkout returns a visible configuration error (`503`) and manual payment recording (partial or full) keeps working. Webhooks verify signatures and enforce idempotency on `(provider, provider_ref)`.
- **Password recovery:** requires SMTP variables (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`); without them, the endpoint returns `503`.
- **Equipment photos:** stored in Cloudflare R2 via the `PHOTOS` binding (JPG/PNG/WebP up to 5 MB, magic-byte checked). Without the binding, upload returns `503`.
- **Single-equipment rentals:** each rental covers one equipment item; partial completion is handled as early return with daily rate and deposit settlement.
- **Demo data:** seeded only on demand (`npm run seed:demo`), never loaded by default in production.

## Running locally

```bash
npm install
npm run build
npx wrangler d1 migrations apply pevra-db --local
npx wrangler dev --local --port 8871
# optional, in another terminal, fictional demo data:
npm run seed:demo
```

Optional local demo account (fictional data): `demo@pevra.example` / `demo-pevra-123`.

## Environment and production

Stack: Svelte 5 + Vite on the frontend; Hono + Cloudflare Workers + D1 + R2 on the backend.

1. Create the D1 database: `npx wrangler d1 create pevra-db` and set `database_id` in `wrangler.toml`.
2. Apply remote migrations: `npx wrangler d1 migrations apply pevra-db --remote`.
3. Create the R2 bucket: `npx wrangler r2 bucket create pevra-photos` (binding `PHOTOS`).
4. Set secrets with `wrangler secret put` (reference in `.dev.vars.example`):
   - `APP_URL` — public HTTPS origin (session cookies set `Secure` automatically on HTTPS).
   - `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` — Mercado Pago checkout and signed webhook.
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — Stripe checkout and signed webhook.
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` — password recovery e-mail.
5. Build and deploy: `npm run build && npx wrangler deploy`.

## Validation

```bash
npm run format:check
npm run check
npm test
npm run build
npm run test:e2e
```

`npm run screenshots` regenerates captures from a running local instance seeded with demo data.

## Ecosystem

Pevra works completely standalone. When used alongside other tools in the same suite, natural integration points are: Pix charge issuance (Iltro), CRM lead conversion into rental customers (Ostiva), signed/idempotent webhook delivery (Nuncia), and unified operational overview (Gralo).

## Photo credit

Landing hero photo (`public/img/hero-1400.jpg`, `public/img/hero-720.jpg`): *"Case mini excavator - Arlington, MA.jpg"* by Daderot, Wikimedia Commons, **CC0 1.0** public domain (`https://commons.wikimedia.org/wiki/File:Case_mini_excavator_-_Arlington,_MA.jpg`), cropped and compressed locally with `scripts/prepare-photo.mjs`.
