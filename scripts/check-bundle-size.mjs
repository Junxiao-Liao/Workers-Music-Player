import { readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { gzipSync } from 'node:zlib';

const limitKb = Number(process.argv[2]);
const dist = path.resolve('frontend/dist');
const html = await readFile(path.join(dist, 'index.html'), 'utf8');
const initialScripts = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(([, url]) => url);
const sizes = await Promise.all(
	[...new Set(initialScripts)].map(async (url) => gzipSync(await readFile(path.join(dist, url))).length)
);
const totalKb = sizes.reduce((sum, size) => sum + size, 0) / 1000;

console.log(`First-load JavaScript: ${totalKb.toFixed(1)} KB gzipped, limit ${limitKb} KB`);
if (sizes.length === 0 || !(totalKb <= limitKb)) process.exitCode = 1;
