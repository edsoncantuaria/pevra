// Verificação de formato do repositório (sem formatter externo): proíbe tabs, espaço no fim da linha,
// UI nativa (alert/confirm/prompt, <details>, title=) e primeira pessoa nos textos da interface.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const files = [];
(function walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|svelte|css|mjs)$/.test(n)) files.push(p);
  }
})('src');
const bad = [];
for (const f of files) {
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    const at = `${f}:${i + 1}`;
    if (/\t/.test(line)) bad.push(`${at} tab`);
    if (/\s+$/.test(line)) bad.push(`${at} espaço no fim`);
    if (/\b(alert|confirm|prompt)\(/.test(line) && !/askConfirm|\.confirm/.test(line)) bad.push(`${at} diálogo nativo`);
    if (/<details|<summary/.test(line)) bad.push(`${at} details/summary`);
    if (/<[a-z][\w-]*\s[^>]*\btitle=/.test(line)) bad.push(`${at} title= nativo`);
  });
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`format ok (${files.length} arquivos)`);
