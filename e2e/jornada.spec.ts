import { expect, test } from '@playwright/test';
import { inDays, login, nav, pickRange, register, uniqueEmail } from './helpers';

test('jornada completa: equipamento com foto, choque de período, contrato, parcial, remarcar, cancelar, devolução com avaria, relatório e relogar', async ({ page }) => {
  const email = uniqueEmail();
  await register(page, email);
  await expect(page.getByText('Primeiros passos')).toBeVisible();

  // Equipamento com foto (upload real para o R2 local) e validação de campos.
  await page.getByRole('button', { name: 'Cadastrar equipamento' }).click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Campo obrigatório.')).toBeVisible();
  await page.getByLabel('Nome', { exact: true }).fill('Gerador 15 kVA');
  await page.getByLabel('Categoria').fill('gerador');
  await page.getByLabel('Diária (R$)').fill('450');
  await page.getByLabel('Caução (R$)').fill('1000');
  await page.locator('#eq-photo').setInputFiles('public/img/hero-720.jpg');
  await expect(page.getByText('hero-720.jpg')).toBeVisible();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Equipamento salvo.')).toBeVisible();
  await expect(page.getByAltText('Foto de Gerador 15 kVA').first()).toBeVisible();

  // Foto inválida é recusada com mensagem clara.
  await page.getByRole('button', { name: 'Editar' }).first().click();
  await page.locator('#eq-photo').setInputFiles({ name: 'falso.png', mimeType: 'image/png', buffer: Buffer.from('não é imagem') });
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'não é uma imagem JPG, PNG ou WebP' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();

  // Cliente: documento validado (CPF/CNPJ).
  await nav(page, 'Clientes');
  await page.getByRole('button', { name: 'Novo cliente' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Construtora Exemplo LTDA');
  await page.getByLabel('CPF/CNPJ').fill('11.222.333/0001-80');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('CPF ou CNPJ inválido.')).toBeVisible();
  await page.getByLabel('CPF/CNPJ').fill('11.222.333/0001-81');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Construtora Exemplo LTDA')).toBeVisible();

  // Quadro mostra o equipamento livre; reservar um período.
  await nav(page, 'Quadro');
  await expect(page.locator('.board-row').getByText('Livre agora')).toBeVisible();
  await page.getByRole('button', { name: 'Nova locação' }).click();
  await pickRange(page, inDays(2), inDays(4));
  await page.getByRole('button', { name: 'Reservar e gerar contrato' }).click();
  await expect(page.getByText(/Locação PV-\d{6}-\w{6} criada/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar entrega' })).toBeVisible();

  // Mesmo período: o calendário bloqueia e explica o choque (dias ocupados não aceitam clique).
  await page.keyboard.press('Escape');
  await nav(page, 'Quadro');
  await page.getByRole('button', { name: 'Nova locação' }).click();
  await expect(page.getByRole('button', { name: inDays(3).toLocaleDateString('pt-BR', { dateStyle: 'full' }), exact: true })).toBeDisabled();
  await pickRange(page, inDays(1), inDays(5));
  await expect(page.getByRole('alert').filter({ hasText: 'Choque de período' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();

  // Detalhe da locação: contrato numerado, caução e cobrança.
  await nav(page, 'Locações');
  await page.locator('tbody tr').first().click();
  await expect(page.getByRole('dialog').getByText('R$ 1.000,00').first()).toBeVisible();
  await page.getByRole('button', { name: 'Ver contrato' }).click();
  await expect(page.getByRole('heading', { name: 'Contrato de locação de equipamento' })).toBeVisible();
  await page.keyboard.press('Escape');

  // Entrega, pagamento parcial com recibo.
  await page.getByRole('button', { name: 'Registrar entrega' }).click();
  await expect(page.getByText('Entrega registrada. Equipamento na rua.')).toBeVisible();
  await page.getByRole('button', { name: 'Receber pagamento' }).click();
  await page.getByLabel('Valor (R$)').fill('500');
  await page.locator('#pay-form').getByRole('radio', { name: 'Dinheiro' }).click();
  await page.getByRole('button', { name: 'Receber pagamento' }).last().click();
  await expect(page.getByRole('heading', { name: 'Recibo de pagamento' })).toBeVisible();
  await expect(page.getByText(/RC-\d{6}-\w{6}/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Parcial')).toBeVisible();
  await page.keyboard.press('Escape');

  // Quadro: equipamento na rua, sem período livre hoje.
  await nav(page, 'Quadro');
  await page.getByRole('button', { name: /Abrir locação de Gerador/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Na rua');
  await page.keyboard.press('Escape');

  // Devolução antecipada com avaria abatida da caução; equipamento vai para a oficina.
  await nav(page, 'Locações');
  await page.locator('tbody tr').first().click();
  await page.getByRole('button', { name: 'Registrar devolução' }).click();
  await page.getByRole('radio', { name: 'Com avaria' }).click();
  await page.getByLabel('Valor da avaria (R$)').fill('300');
  await page.getByRole('checkbox', { name: /Abater a avaria da caução/ }).click();
  await expect(page.getByText('Devolução antes do previsto')).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar devolução' }).click();
  await expect(page.getByText(/a estornar na Cobrança|Devolução registrada/)).toBeVisible();
  await page.keyboard.press('Escape');
  await nav(page, 'Quadro');
  await expect(page.locator('.board-row').first()).toContainText('Oficina');

  // Relatório e exportação.
  await nav(page, 'Relatórios');
  await expect(page.getByText('Recebido', { exact: true })).toBeVisible();
  const csv = await page.request.get('/api/export/reservations.csv');
  expect(csv.ok()).toBeTruthy();
  expect(await csv.text()).toContain('PV-');
  const backup = await (await page.request.get('/api/backup')).json();
  expect(backup.equipment).toHaveLength(1);
  expect(JSON.stringify(backup)).not.toMatch(/password_hash|token_hash/);

  // Sair e relogar: tudo persiste.
  await nav(page, 'Conta');
  await page.getByRole('button', { name: 'Sair' }).last().click();
  await login(page, email);
  await nav(page, 'Equipamentos');
  await expect(page.getByText('Gerador 15 kVA')).toBeVisible();
  await expect(page.getByAltText('Foto de Gerador 15 kVA').first()).toBeVisible();
});

test('remarcar, cancelar preservando o pago e estornar', async ({ page }) => {
  await register(page, uniqueEmail('remarca'));
  await page.getByRole('button', { name: 'Cadastrar equipamento' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Betoneira 400 L');
  await page.getByLabel('Diária (R$)').fill('180');
  await page.getByLabel('Caução (R$)').fill('500');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await nav(page, 'Clientes');
  await page.getByRole('button', { name: 'Novo cliente' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Reformas Modelo');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await nav(page, 'Locações');
  await page.getByRole('button', { name: 'Reservar equipamento' }).click();
  await pickRange(page, inDays(3), inDays(4));
  await page.getByRole('button', { name: 'Reservar e gerar contrato' }).click();
  await expect(page.getByRole('dialog')).toContainText('R$ 860,00');

  // Remarcar para outro período; o valor acompanha as diárias.
  await page.getByRole('button', { name: 'Mais ações' }).click();
  await page.getByRole('menuitem', { name: 'Remarcar' }).click();
  await pickRange(page, inDays(6), inDays(8));
  await page.getByRole('button', { name: 'Remarcar', exact: true }).click();
  await expect(page.getByText('Período remarcado.')).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('R$ 540,00');

  // Pagamento parcial, cancelamento (confirmação própria) e estorno.
  await page.getByRole('button', { name: 'Receber pagamento' }).click();
  await page.getByLabel('Valor (R$)').fill('200');
  await page.getByRole('button', { name: 'Receber pagamento' }).last().click();
  await expect(page.getByRole('heading', { name: 'Recibo de pagamento' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Mais ações' }).click();
  await page.getByRole('menuitem', { name: 'Cancelar locação' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar locação' }).click();
  await expect(page.getByText(/R\$\s200,00 pago ficou para estorno/)).toBeVisible();
  await page.keyboard.press('Escape');
  await nav(page, 'Cobrança');
  await expect(page.getByText('A estornar').first()).toBeVisible();
  await page.getByRole('button', { name: 'Registrar estorno' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Registrar estorno' }).click();
  await expect(page.getByText('Estorno registrado.')).toBeVisible();
  // O período volta a ficar livre no quadro.
  await nav(page, 'Quadro');
  await expect(page.locator('.board-row').getByText('Livre agora')).toBeVisible();
});

test('isolamento: outra locadora não acessa dados alheios', async ({ browser }) => {
  const a = await browser.newPage(); const b = await browser.newPage();
  await register(a, uniqueEmail('a'), 'Locadora A');
  const created = await a.evaluate(async (): Promise<{ id: string }> => (await fetch('/api/equipment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Privado', daily_cents: 1000 }) })).json());
  await register(b, uniqueEmail('b'), 'Locadora B');
  const status = (path: string) => b.evaluate(async (p) => (await fetch(p)).status, path);
  expect(await status(`/api/equipment/${created.id}/photo`)).toBe(404);
  expect(await b.evaluate(async (id) => (await fetch(`/api/equipment/${id}`, { method: 'DELETE' })).status, created.id)).toBe(404);
  expect(await status('/api/reservations/qualquer/contract')).toBe(404);
  expect(await status('/api/payments/qualquer/receipt')).toBe(404);
  const dash = await b.evaluate(async (): Promise<{ equipment: unknown[] }> => (await fetch('/api/dashboard')).json());
  expect(dash.equipment).toHaveLength(0);
  const anon = await b.context().browser()!.newPage();
  await anon.goto('/');
  expect(await anon.evaluate(async () => (await fetch('/api/dashboard')).status)).toBe(401);
});

test('webhook assinado: assinatura inválida é recusada e sem segredo falha visível', async ({ request }) => {
  const stripe = await request.post('/api/webhooks/stripe', { data: '{}', headers: { 'stripe-signature': 't=1,v1=abc' } });
  expect([400, 503]).toContain(stripe.status());
  const mp = await request.post('/api/webhooks/mercadopago', { data: '{}' });
  expect([400, 503]).toContain(mp.status());
});
