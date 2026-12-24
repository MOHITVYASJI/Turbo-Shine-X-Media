import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve('images');
const limits = [
  { match: 'hero-banners', width: 1440, quality: 78 },
  { match: 'before-after', width: 1280, quality: 80 },
  { match: 'services', width: 960, quality: 78 },
  { match: 'subscriptions', width: 1000, quality: 80 },
  { match: 'seo', width: 1200, quality: 78 },
  { match: 'branding', width: 900, quality: 84 },
  { match: 'hero/', width: 1440, quality: 78 },
];
const walk = async (dir) => {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full));
    else if (/\.webp$/i.test(entry.name)) files.push(full);
  }
  return files;
};
const files = await walk(root);
let before = 0, after = 0, changed = 0, variants = 0;
for (const file of files) {
  const rel = path.relative(root, file).replaceAll(path.sep, '/');
  const rule = limits.find(x => rel.includes(x.match)) || { width: 1200, quality: 79 };
  const original = await fs.readFile(file);
  const meta = await sharp(original).metadata();
  const pipeline = sharp(original).rotate().resize({
    width: rule.width, height: rule.width, fit: 'inside', withoutEnlargement: true,
  }).webp({ quality: rule.quality, effort: 6, smartSubsample: true });
  const optimized = await pipeline.toBuffer();
  before += original.length;
  if (optimized.length < original.length * 0.985 || (meta.width || 0) > rule.width || (meta.height || 0) > rule.width) {
    await fs.writeFile(file, optimized);
    after += optimized.length;
    changed++;
  } else {
    after += original.length;
  }
  // Generate width-specific WebP variants for responsive srcset delivery.
  const parsed = path.parse(file);
  const dims = [480, 800, 1200].filter(w => w < rule.width && w < (meta.width || 0));
  for (const width of dims) {
    const variantPath = path.join(parsed.dir, parsed.name + '-' + width + '.webp');
    const variant = await sharp(original).rotate().resize({ width, withoutEnlargement: true }).webp({
      quality: rule.quality, effort: 6, smartSubsample: true,
    }).toBuffer();
    await fs.writeFile(variantPath, variant);
    variants++;
  }
}
const saved = before - after;
console.log(JSON.stringify({
  processed: files.length, replaced: changed, variants,
  beforeBytes: before, afterBytes: after,
  savedBytes: saved, savedPercent: before ? Number((saved / before * 100).toFixed(1)) : 0,
}, null, 2));
