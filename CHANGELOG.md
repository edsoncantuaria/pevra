# Changelog

## 1.0.0 — 2026-12-12

- Primeira versão do Pevra: quadro de sombras do galpão, equipamentos, clientes, reservas com trava de período, contrato numerado, cobranças em até 12x com pagamento parcial, checkout Mercado Pago/Stripe com webhook assinado, devolução com vistoria/avaria, conta com sessão e recuperação de senha por SMTP, interface em pt-BR, EN e ES.

## Não lançado

- Foto do equipamento no cadastro e na edição (JPG/PNG/WebP até 5 MB, validação pelos bytes no servidor, R2 pelo binding `PHOTOS`), exibida no quadro de sombras, na lista e na reserva, com trocar/remover e silhueta quando não há foto. Migração `0002_equipment_photo.sql`.
- Identidade aprofundada: landing em verde-galpão profundo, app neutro denso com verde como acento, sombra mínima e números tabulares.
