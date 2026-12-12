import { expect, test } from '@playwright/test';

test('rental flow: register, equipment, customer, booking, pickup, partial payment, return', async ({ page }) => {
  const email = `dona-${Date.now()}@exemplo.example`;
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Meu galpão, minhas locações.' })).toBeVisible();
  await page.getByRole('button', { name: 'Começar agora' }).click();
  await page.getByLabel('Nome da minha locadora').fill('Locadora Exemplo (fictícia)');
  await page.getByLabel('Meu e-mail').fill(email);
  await page.getByLabel('Minha senha').fill('senha-de-teste-123');
  await page.getByRole('button', { name: 'Criar minha conta' }).click();
  await expect(page.getByRole('heading', { name: /Meu dia no galpão/ })).toBeVisible();

  await page.getByRole('button', { name: /Equipamentos/ }).first().click();
  await page.getByLabel('Nome', { exact: true }).fill('Gerador 15 kVA');
  await page.getByLabel('Categoria').fill('gerador');
  await page.getByLabel('Diária (R$)').fill('450');
  await page.getByLabel('Caução (R$)').fill('1000');
  await page.locator('#eq-photo').setInputFiles('docs/assets/quadro-390.png');
  await expect(page.getByText('quadro-390.png')).toBeVisible();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Gerador 15 kVA')).toBeVisible();
  await expect(page.getByAltText('Foto de Gerador 15 kVA').first()).toBeVisible();

  await page.getByRole('button', { name: /Clientes/ }).first().click();
  await page.getByLabel('Nome', { exact: true }).fill('Construtora Exemplo LTDA');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Construtora Exemplo LTDA')).toBeVisible();

  await page.getByRole('button', { name: /Reservas/ }).first().click();
  const start = new Date(Date.now() + 864e5); const end = new Date(Date.now() + 3 * 864e5);
  const local = (d: Date) => { const p = (n: number) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  await page.getByLabel('Retirada').fill(local(start));
  await page.getByLabel('Devolução prevista').fill(local(end));
  await page.getByRole('button', { name: /Parcelas/ }).click();
  await page.getByRole('option', { name: '3x' }).click();
  await page.getByRole('button', { name: 'Reservar e gerar contrato' }).click();
  await expect(page.getByText(/PV-\d{6}-/)).toBeVisible();

  // Overlapping booking must be refused.
  await page.getByLabel('Retirada').fill(local(start));
  await page.getByLabel('Devolução prevista').fill(local(end));
  await page.getByRole('button', { name: 'Reservar e gerar contrato' }).click();
  await expect(page.getByRole('alert')).toContainText('equipment_unavailable');

  await page.getByRole('button', { name: 'Registrar retirada' }).click();
  await page.getByRole('button', { name: /Cobranças/ }).first().click();
  await page.getByLabel('Valor (R$)').fill('500');
  await page.getByRole('button', { name: 'Registrar pagamento', exact: true }).click();
  await expect(page.getByText(/Parcial/)).toBeVisible();

  await page.getByRole('button', { name: /Reservas/ }).first().click();
  await page.getByRole('button', { name: 'Registrar devolução' }).click();
  await page.getByRole('button', { name: 'Confirmar devolução' }).click();
  await expect(page.getByAltText('Foto de Gerador 15 kVA').first()).toBeVisible();
  await page.getByRole('button', { name: /Quadro/ }).first().click();
  await expect(page.getByText(/No galpão/).first()).toBeVisible();
  await expect(page.getByAltText('Foto de Gerador 15 kVA')).toBeVisible();

  // Remove the photo from the edit form; the silhouette comes back.
  await page.getByRole('button', { name: /Equipamentos/ }).first().click();
  await page.getByRole('button', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Remover foto' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Manter' }).click();
  await expect(page.getByAltText('Foto de Gerador 15 kVA').first()).toBeVisible();
  await page.getByRole('button', { name: 'Remover foto' }).click();
  await page.getByRole('button', { name: 'Sim, remover foto' }).click();
  await expect(page.getByAltText('Foto de Gerador 15 kVA')).toHaveCount(0);
});

test('landing fits mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Meu galpão, minhas locações.' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
