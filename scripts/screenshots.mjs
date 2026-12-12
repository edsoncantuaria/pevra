import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const base = process.env.PEVRA_URL || 'http://127.0.0.1:8871';
const out = process.env.SHOTS_DIR || 'docs/assets';
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
for (const [name, width, height] of [['landing-1440', 1440, 1000], ['landing-390', 390, 844]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(base); await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${name}.png` }); await page.close();
}
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto(base);
await page.getByRole('button', { name: 'Entrar' }).first().click();
await page.getByLabel('Meu e-mail').fill(process.env.DEMO_EMAIL || 'demo@pevra.example');
await page.getByLabel('Minha senha').fill(process.env.DEMO_PASSWORD || 'demo-pevra-123');
await page.getByRole('button', { name: 'Entrar' }).last().click();
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/quadro-1440.png` });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/quadro-390.png` });
await browser.close();
console.log('capturas em', out);
