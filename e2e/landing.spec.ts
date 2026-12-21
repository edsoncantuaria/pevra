import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { inDays, register, uniqueEmail } from './helpers';

async function settle(page: import('@playwright/test').Page) {
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); });
  await page.waitForTimeout(900);
}
const serious = (r: Awaited<ReturnType<AxeBuilder['analyze']>>) => r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);

test('landing: prova do período aplica a regra real e a foto tem alt', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Locação de equipamentos sem choque de período.');
  await expect(page.getByAltText(/Mini-escavadeira laranja/)).toBeVisible();
  const strip = page.getByRole('group', { name: 'Escolher os dias da locação' });
  const days = strip.getByRole('button');
  // Dias 4-6 da faixa (índices 3-5) são ocupados; escolher do 3º ao 5º dia bate no choque.
  await days.nth(2).click(); await days.nth(4).click();
  await expect(page.getByRole('status')).toContainText('Choque de período');
  await expect(page.getByRole('button', { name: 'Reservar este período' })).toBeDisabled();
  // Período livre reserva e percorre contrato → entrega → devolução → cobrança com recibo.
  await days.nth(0).click(); await days.nth(1).click();
  await expect(page.getByRole('status')).toContainText('Período livre');
  await page.getByRole('button', { name: 'Reservar este período' }).click();
  await expect(page.getByRole('status')).toContainText(/Contrato PV-\d{6}-/);
  await page.getByRole('button', { name: 'Registrar entrega' }).click();
  await expect(page.getByRole('status')).toContainText('Equipamento na rua');
  await page.getByRole('button', { name: 'Registrar devolução' }).click();
  await page.getByRole('radio', { name: 'Com avaria' }).click();
  await page.getByRole('button', { name: 'Receber metade' }).click();
  await expect(page.getByRole('status')).toContainText(/Recibo RC-\d{6}-/);
});

test('landing: FAQ próprio, idiomas por bandeira e sem diálogo nativo', async ({ page }) => {
  await page.goto('/');
  const q = page.getByRole('button', { name: 'Como funciona o pagamento parcial?' });
  await q.click(); await expect(q).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('details')).toHaveCount(0);
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Equipment rental with no period clashes.');
  await page.getByRole('radio', { name: 'Español' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Alquiler de equipos sin choques de período.');
  await expect(page.locator('select, input[type=checkbox], input[type=radio]')).toHaveCount(0);
});

for (const [name, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]] as const) {
  test(`acessibilidade e overflow no ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/'); await settle(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect(serious(await new AxeBuilder({ page }).analyze())).toEqual([]);
    const email = uniqueEmail(`ax${name}`);
    await register(page, email);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect(serious(await new AxeBuilder({ page }).analyze())).toEqual([]);
    // Telas internas com dados: equipamento, cliente e locação criados pela API.
    await page.evaluate(async (d) => {
      const post = (p: string, b: unknown) => fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json() as Promise<{ id: string }>);
      const eq = await post('/api/equipment', { name: 'Compressor 10 pcm', category: 'compressor', daily_cents: 22000, deposit_cents: 60000 });
      const cu = await post('/api/customers', { name: 'Cliente Exemplo' });
      await post('/api/reservations', { equipment_id: eq.id, customer_id: cu.id, starts_at: d.s, ends_at: d.e, installments: 2 });
    }, { s: inDays(2).toISOString(), e: inDays(4).toISOString() });
    await page.reload(); await expect(page.getByRole('heading', { name: 'Quadro de disponibilidade' })).toBeVisible();
    for (const tab of ['Quadro', 'Equipamentos', 'Clientes', 'Locações', 'Cobrança', 'Relatórios', 'Conta']) {
      const target = w > 860 ? page.locator('.side').getByRole('button', { name: tab, exact: true }) : page.locator('.bottombar').getByRole('button', { name: tab, exact: true });
      if (await target.count()) await target.click();
      else { await page.locator('.bottombar').getByRole('button', { name: 'Mais' }).click(); await page.getByRole('menuitem', { name: tab }).click(); }
      await page.waitForTimeout(250);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${tab} overflow`).toBeLessThanOrEqual(0);
      expect(serious(await new AxeBuilder({ page }).analyze()), `${tab} axe`).toEqual([]);
    }
  });
}
