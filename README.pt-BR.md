# Pevra

[English](README.md) · [Español](README.es.md)

Locação de equipamentos sem choque de período. O Pevra organiza a operação de uma locadora: quadro de disponibilidade por dia (disponível, reservado, na rua, atrasado, oficina), cadastro de equipamentos com foto no R2, clientes com validação de CPF/CNPJ, reservas com trava de sobreposição e remarcação, contrato numerado (`PV-AAAAMM-XXXXXX`), caução, cobrança Pix/cartão em até 12x com pagamento parcial e recibo numerado (`RC-AAAAMM-XXXXXX`), cancelamento preservando o pago para estorno, devolução antecipada ou no prazo com vistoria e abatimento de avaria na caução, oficina, relatórios por período e exportação CSV/JSON.

## Telas

![Landing](docs/assets/landing-1440.png)
![Quadro de disponibilidade](docs/assets/sistema-1440.png)
![Detalhe da locação](docs/assets/locacao-detalhe-1440.png)
![Contrato](docs/assets/contrato-1440.png)
![Relatórios](docs/assets/relatorio-1440.png)
![Quadro no celular](docs/assets/sistema-390.png)

## Identidade visual e controles

Pátio e ficha de retirada: fundo concreto frio (`#E9E7E2`), superfícies claras (`#FBFAF7`), sidebar grafite quente (`#2A2620`) recolhível para coluna só de ícones com estado persistido e barra inferior de 5 destinos no celular, acento amarelo-obra contido (`#E3B226` / `#8A6508`), tipografia Saira Semi Condensed 500/600 + Karla 400/500/600 embutida via `@fontsource` e ícones `lucide-static` (marca `Forklift`). Todos os controles (combobox, calendário de período com dias bloqueados, rádio segmentado, caixa de seleção, seletor de foto, modal/drawer, menu, toast, tooltip e confirmação) são componentes próprios — sem diálogos nem seletores nativos do navegador. Disponível em português (Brasil), inglês e espanhol com bandeiras embutidas.

## Limites honestos

- **Cobrança online:** Mercado Pago e Stripe dependem das variáveis de ambiente (`MP_ACCESS_TOKEN` / `STRIPE_SECRET_KEY`). Sem chave, a cobrança online responde erro visível de configuração (`503`) e o registro manual (parcial ou total) continua funcionando. Webhooks validam assinatura e garantem idempotência por `(provider, provider_ref)`.
- **Recuperação de senha:** depende de SMTP configurado (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`); sem configuração, responde `503`.
- **Fotos dos equipamentos:** salvas no Cloudflare R2 pelo binding `PHOTOS` (JPG/PNG/WebP até 5 MB, conferidos por assinatura de bytes). Sem o binding, o envio responde `503`.
- **Locação por equipamento:** cada locação cobre um equipamento; o encerramento parcial ocorre como devolução antecipada com acerto proporcional das diárias e da caução.
- **Dados de demonstração:** carregados apenas sob demanda (`npm run seed:demo`), nunca como padrão em produção.

## Rodando local

```bash
npm install
npm run build
npx wrangler d1 migrations apply pevra-db --local
npx wrangler dev --local --port 8871
# opcional, em outro terminal, dados fictícios de demonstração:
npm run seed:demo
```

Conta de demonstração local opcional (dados fictícios): `demo@pevra.example` / `demo-pevra-123`.

## Ambiente e produção

Stack: Svelte 5 + Vite no front; Hono + Cloudflare Workers + D1 + R2 no back.

1. Crie o banco D1: `npx wrangler d1 create pevra-db` e cole o `database_id` em `wrangler.toml`.
2. Aplique as migrations remotas: `npx wrangler d1 migrations apply pevra-db --remote`.
3. Crie o bucket R2: `npx wrangler r2 bucket create pevra-photos` (binding `PHOTOS`).
4. Defina os segredos com `wrangler secret put` (modelo em `.dev.vars.example`):
   - `APP_URL` — origem pública HTTPS (cookies de sessão aplicam `Secure` automaticamente em HTTPS).
   - `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` — checkout e webhook assinado do Mercado Pago.
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — checkout e webhook assinado do Stripe.
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` — e-mail de redefinição de senha.
5. Compile e publique: `npm run build && npx wrangler deploy`.

## Validação

```bash
npm run format:check
npm run check
npm test
npm run build
npm run test:e2e
```

`npm run screenshots` regenera as capturas a partir do app local rodando com a base de demonstração.

## Ecossistema

O Pevra funciona de forma independente. Quando usado junto com outros sistemas da mesma suíte, os pontos naturais de conexão são: emissão de cobrança Pix (Iltro), conversão de lead de CRM em cliente (Ostiva), entrega de webhooks assinados e idempotentes (Nuncia) e painel consolidado (Gralo).

## Crédito da foto

Foto principal da landing (`public/img/hero-1400.jpg`, `public/img/hero-720.jpg`): *"Case mini excavator - Arlington, MA.jpg"*, de Daderot, Wikimedia Commons, licença **CC0 1.0** domínio público (`https://commons.wikimedia.org/wiki/File:Case_mini_excavator_-_Arlington,_MA.jpg`), recortada e recomprimida localmente via `scripts/prepare-photo.mjs`.
