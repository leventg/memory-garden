#!/usr/bin/env node
// Uygulama simgesini bitki çizicisinden üretir: icons/icon.svg (+ maskable sürüm).
// PNG'ler için: bkz. README "Simgeler".
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { plantSVG } from '../js/plants.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const inner = plantSVG(4, 0).replace(/^<svg[^>]*>|<\/svg>$/g, '');

// scale: bitkinin tuvale oranı. Maskable simgede kenarlar kırpılabildiği için bitki daha küçük durur.
const icon = (radius, scale) => {
  const size = 80 * scale;
  const x = (512 - 64 * scale) / 2;
  const y = (512 - size) / 2 + 6 * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${radius}" fill="#e7f1e8"/><circle cx="256" cy="256" r="${30 * scale}" fill="#d9efdf"/><g transform="translate(${x} ${y}) scale(${scale})">${inner}</g></svg>\n`;
};

writeFileSync(join(ROOT, 'icons/icon.svg'), icon(112, 5.4));
writeFileSync(join(ROOT, 'icons/icon-maskable.svg'), icon(0, 4.1));
console.log('icons/icon.svg, icons/icon-maskable.svg');
