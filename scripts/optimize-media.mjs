import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve('images');
const allowed = new Set(['.webp', '.jpg', '.jpeg', '.png']);
let optimized = 0;
let saved = 0;

async function walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { await walk(file); continue; }
    if (!allowed.has(path.extname(entry.name).toLowerCase())) continue;
    const input = await fs.readFile(file);
    if (input.length < 35 * 1024) continue;
    const metadata = await sharp(input, { failOn: 'none' }).metadata();
    if (!metadata.width || !metadata.height) continue;
    const maxWidth = file.includes('/hero-banners/') || file.includes('/hero/') ? 1440 : 1200;
    const output = await sharp(input, { failOn: 'none' })
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality: 76, effort: 6, smartSubsample: true })
      .toBuffer();
    if (output.length < input.length * 0.97) {
      await fs.writeFile(file.replace(/\.(webp|jpe?g|png)$/i, '.webp'), output);
      if (!file.endsWith('.webp')) await fs.unlink(file);
      optimized += 1;
      saved += input.length - output.length;
    }
  }
}
await walk(root);
console.log(JSON.stringify({ optimized, savedBytes: saved, savedMiB: +(saved / 1048576).toFixed(2) }));
