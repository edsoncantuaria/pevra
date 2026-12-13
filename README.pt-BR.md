# Pevra

[English](README.md) · [Español](README.es.md)

Galpão e locações. O Pevra é o sistema de uma locadora de equipamentos: quadro de sombras do galpão (no galpão, reservado, na rua, atrasado, oficina), clientes, reservas com trava de período, contrato numerado, cobrança com Pix/cartão em até 12x e pagamento parcial, e devolução com vistoria e avaria.

Identidade visual: a landing é a parede do galpão em verde profundo (#27451F) com o quadro de sombras — silhueta cheia no galpão, contorno vazado no cor do estado na rua — e tipografia Encode Sans; tocar numa silhueta abre a ficha curta com diária, caução e período travado (dados fictícios), e o botão de demonstração mostra o equipamento se soltando da parede na retirada e encaixando de volta na devolução. No celular, a navegação da landing é uma planta baixa simplificada no pé da tela. No app logado, a lateral (e a barra inferior no celular) é a parede verde com marcador amarelo no item ativo; o amarelo fica contido em ação e foco.

![Quadro do galpão](docs/assets/quadro-1440.png)
![Landing](docs/assets/landing-1440.png)

## Rodando local

```bash
npm install
npm run build
npx wrangler d1 migrations apply pevra-db --local
npx wrangler dev --local --port 8871
# em outro terminal, dados fictícios de demonstração:
npm run seed:demo
```

Demo local (dados fictícios): `demo@pevra.example` / `demo-pevra-123`.

## Testes

```bash
npm run check
npm test
npm run test:e2e
```

## Configuração e deploy

Stack: Svelte 5 no front, Hono + Cloudflare Workers + D1 no back.

1. Crie o banco: `npx wrangler d1 create pevra-db` e cole o `database_id` no `wrangler.toml`.
2. Aplique as migrations: `npx wrangler d1 migrations apply pevra-db --remote`.
3. Defina os segredos com `wrangler secret put` (veja `.dev.vars.example`): `APP_URL`, um provedor de pagamento (`MP_ACCESS_TOKEN` + `MP_WEBHOOK_SECRET` ou `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`) e SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) para recuperação de senha.
4. `npm run build && npx wrangler deploy`.

Sem provedor configurado, a cobrança online responde erro claro de configuração; o registro manual de pagamento (parcial ou total) continua funcionando. Webhooks de Mercado Pago e Stripe são validados por assinatura antes de baixar qualquer cobrança.

## Capturas

`npm run screenshots` regenera as capturas em `docs/assets/` a partir do app rodando com a demo.
Fotos dos equipamentos: upload JPG/PNG/WebP até 5 MB no cadastro/edição, guardadas no R2 pelo binding `PHOTOS` (bucket `pevra-photos`; localmente o `wrangler dev --local` simula o R2 e, sem o binding, o upload responde erro claro de configuração). A foto aparece no quadro, na lista e na reserva; sem foto, fica a silhueta.

Os controles da interface são componentes próprios na identidade Pevra (seletor, data com máscara, confirmação, aviso e botão de foto) — nada de diálogo ou seletor nativo do navegador.
