// Gera as versões embutidas da foto da landing (origem: Wikimedia Commons, CC0).
// Uso: node scripts/prepare-photo.mjs <original.jpg>
import sharp from 'sharp';
const src = process.argv[2];
if (!src) throw new Error('informe o arquivo original');
for (const [name, width] of [['hero-1400', 1400], ['hero-720', 720]]) {
  await sharp(src).resize({ width, height: Math.round(width * 0.78), fit: 'cover', position: 'attention' })
    .jpeg({ quality: 72, mozjpeg: true }).toFile(`public/img/${name}.jpg`);
}
