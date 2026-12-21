import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'senha-de-teste-123';
export const uniqueEmail = (tag = 'dona') => `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@exemplo.example`;

export async function register(page: Page, email: string, company = 'Locadora Exemplo (fictícia)') {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('pevra_lang', 'pt'));
  await page.reload();
  await page.getByRole('button', { name: 'Cadastrar locadora' }).first().click();
  await page.getByLabel('Nome da locadora').fill(company);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.locator('form').getByRole('button', { name: 'Cadastrar locadora' }).click();
  await expect(page.getByRole('heading', { name: 'Quadro de disponibilidade' })).toBeVisible();
}
export async function login(page: Page, email: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Entrar' }).first().click();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.locator('form').getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Quadro de disponibilidade' })).toBeVisible();
}
export const nav = (page: Page, name: string) => page.locator('.side').getByRole('button', { name, exact: true }).click();

/** Escolhe um intervalo no calendário próprio pelo rótulo completo do dia (dentro do mês visível). */
export async function pickRange(page: Page, from: Date, to: Date) {
  const label = (d: Date) => d.toLocaleDateString('pt-BR', { dateStyle: 'full' });
  for (const d of [from, to]) {
    const day = page.getByRole('button', { name: label(d), exact: true });
    if (!(await day.count())) await page.getByRole('button', { name: 'Próximo mês' }).click();
    await day.click();
  }
}
export const inDays = (n: number) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
