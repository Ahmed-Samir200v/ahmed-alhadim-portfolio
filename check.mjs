import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';

const root = resolve(import.meta.dirname);
const pages = (await readdir(root)).filter((name) => name.endsWith('.html'));
const errors = [];
for (const page of pages) {
  const html = await readFile(join(root, page), 'utf8');
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  for (const match of html.replace(/<base[^>]*>/, '').matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const value = match[1].replaceAll('&amp;', '&');
    if (/^(https?:|mailto:|tel:|data:)/.test(value)) continue;
    const [pathname, hash] = value.split('#');
    const target = pathname ? resolve(dirname(join(root, page)), pathname) : join(root, page);
    if (!target.startsWith(root)) { errors.push(`${page}: path escapes site: ${value}`); continue; }
    try { if (!(await stat(target)).isFile()) errors.push(`${page}: not a file: ${value}`); }
    catch { errors.push(`${page}: missing: ${value}`); continue; }
    if (hash) {
      const targetHtml = pathname ? await readFile(target, 'utf8') : html;
      const targetIds = pathname ? new Set([...targetHtml.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])) : ids;
      if (!targetIds.has(hash)) errors.push(`${page}: missing anchor: ${value}`);
    }
  }
  for (const match of html.matchAll(/\bsrcset="([^"]+)"/g)) {
    for (const item of match[1].split(',')) {
      const src = item.trim().split(' ')[0];
      try { await stat(join(root, src)); } catch { errors.push(`${page}: missing srcset image: ${src}`); }
    }
  }
  const images = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  images.forEach((tag) => { if (!/\balt="[^"]*"/.test(tag)) errors.push(`${page}: image without alt`); });
}
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
else console.log(`PASS: ${pages.length} pages, local paths, anchors, and image alt text`);
