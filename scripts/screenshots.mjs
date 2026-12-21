// Capturas determinísticas a partir do servidor local com os dados de demonstração (npm run seed:demo).
// Uso: SHOTS_DIR=capturas-depois npm run screenshots
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const base = process.env.PEVRA_URL || 'http://127.0.0.1:8871';
const out = process.env.SHOTS_DIR || 'docs/assets';
const email = process.env.DEMO_EMAIL || 'demo@pevra.example';
const password = process.env.DEMO_PASSWORD || 'demo-pevra-123';
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const shot = (page, name, full = false) => page.screenshot({ path: `${out}/${name}.png`, fullPage: full });

async function login(page, lang = 'pt') {
  await page.goto(base);
  await page.evaluate((l) => localStorage.setItem('pevra_lang', l), lang);
  await page.reload();
  await page.getByRole('button', { name: /^(Entrar|Sign in)$/ }).first().click();
  await page.locator('#au-email').fill(email);
  await page.locator('#au-pass').fill(password);
  await page.locator('form').getByRole('button', { name: /^(Entrar|Sign in)$/ }).click();
  await page.locator('.main').first().waitFor();
  await page.waitForTimeout(500);
}
const nav = (page, name) => page.getByRole('button', { name, exact: true }).first().click().then(() => page.waitForTimeout(350));

for (const [tag, width, height] of [['1440', 1440, 900], ['390', 390, 844]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(base); await page.waitForTimeout(900);
  await shot(page, `landing-inicial-${tag}`); await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, 0); });
  await page.waitForTimeout(600); await shot(page, `landing-completa-${tag}`, true);
  await page.getByRole('button', { name: 'Entrar' }).first().click(); await page.waitForTimeout(300); await shot(page, `login-${tag}`);
  await page.close();
  const app = await browser.newPage({ viewport: { width, height } });
  await login(app); await shot(app, `sistema-${tag}`);
  if (width > 1000) {
    await nav(app, 'Equipamentos'); await shot(app, 'equipamentos-1440');
    await app.getByRole('button', { name: 'Editar' }).first().click(); await app.waitForTimeout(300); await shot(app, 'equipamento-form-1440');
    await app.keyboard.press('Escape');
    await nav(app, 'Clientes'); await shot(app, 'clientes-1440');
    await nav(app, 'Locações'); await shot(app, 'locacoes-1440');
    await app.locator('tbody tr').first().click(); await app.waitForTimeout(400); await shot(app, 'locacao-detalhe-1440');
    await app.getByRole('button', { name: 'Ver contrato' }).click(); await app.waitForTimeout(400); await shot(app, 'contrato-1440');
    await app.keyboard.press('Escape'); await app.keyboard.press('Escape');
    await app.getByRole('button', { name: 'Nova locação' }).first().click(); await app.waitForTimeout(400); await shot(app, 'nova-locacao-1440');
    await app.keyboard.press('Escape');
    await nav(app, 'Cobrança'); await shot(app, 'cobranca-1440');
    await nav(app, 'Relatórios'); await shot(app, 'relatorio-1440');
    await nav(app, 'Quadro');
    await app.getByRole('button', { name: 'Recolher menu' }).click(); await app.waitForTimeout(400); await shot(app, 'sistema-recolhido-1440');
    await app.getByRole('button', { name: 'Expandir menu' }).click();
  } else {
    await nav(app, 'Locações'); await shot(app, 'locacoes-390'); await nav(app, 'Equipamentos'); await shot(app, 'equipamentos-390'); await nav(app, 'Cobrança'); await shot(app, 'cobranca-390');
  }
  await app.close();
}
const en = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await login(en, 'en'); await shot(en, 'sistema-en-1440'); await en.close();
await browser.close();
console.log('capturas em', out);
