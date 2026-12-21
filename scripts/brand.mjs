// Gera favicon, ícones PWA e og.png da marca (ícone Forklift do lucide-static, sem desenho próprio).
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const raw = readFileSync('node_modules/lucide-static/icons/forklift.svg', 'utf8');
const paths = raw.replace(/<!--[\s\S]*?-->/, '').replace(/<svg[^>]*>/, '').replace('</svg>', '');
const mark = (size, pad) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
<rect width="64" height="64" rx="${pad ? 0 : 12}" fill="#2A2620"/>
<g transform="translate(${pad ? 14 : 12} ${pad ? 14 : 12}) scale(${pad ? 1.5 : 1.67})" fill="none" stroke="#E3B226" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`;
writeFileSync('public/favicon.svg', mark(64, false));
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512]]) await sharp(Buffer.from(mark(size, true))).resize(size, size).png().toFile(`public/${name}`);

const fonts = ['node_modules/@fontsource/saira-semi-condensed/files/saira-semi-condensed-latin-600-normal.woff2', 'node_modules/@fontsource/karla/files/karla-latin-400-normal.woff2']
  .map((f) => readFileSync(f).toString('base64'));
const photo = readFileSync('public/img/hero-1400.jpg').toString('base64');
const html = `<style>@font-face{font-family:S;src:url(data:font/woff2;base64,${fonts[0]})}@font-face{font-family:K;src:url(data:font/woff2;base64,${fonts[1]})}
body{margin:0;width:1200px;height:630px;background:#2A2620;display:grid;grid-template-columns:560px 1fr;font-family:K;color:#E9E4D8}
.l{padding:56px;display:flex;flex-direction:column;justify-content:space-between}.b{display:flex;align-items:center;gap:14px;font:600 34px S}
.m{width:52px;height:52px;border-radius:6px;background:#E3B226;display:grid;place-items:center}h1{font:600 58px/1.02 S;margin:0;color:#FBFAF7}
p{margin:16px 0 0;font-size:22px;color:#A89F8E}.r{background:url(data:image/jpeg;base64,${photo}) center/cover;border-left:6px solid #E3B226}</style>
<div class=l><div class=b><span class=m><svg width=32 height=32 viewBox="0 0 24 24" fill=none stroke="#2A2620" stroke-width=2 stroke-linecap=round stroke-linejoin=round>${paths}</svg></span>Pevra</div>
<div><h1>Locação de equipamentos sem choque de período.</h1><p>Quadro de disponibilidade, contrato, caução e recibo.</p></div></div><div class=r></div>`;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.setContent(html); await p.screenshot({ path: 'public/og.png' }); await b.close();
console.log('marca gerada em public/');
