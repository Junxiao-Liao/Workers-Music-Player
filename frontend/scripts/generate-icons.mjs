import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const publicDir = path.resolve(import.meta.dirname, '../public');
const mark = await readFile(path.join(publicDir, 'brand.svg'), 'utf8');
const squareMark = mark.replace(' rx="18"', '');
const maskableMark = squareMark.replace('viewBox="0 0 64 64"', 'viewBox="-12 -12 88 88"').replace('width="64" height="64"', 'x="-12" y="-12" width="88" height="88"');

const icons = [
	{ name: 'icon-192.png', size: 192, svg: mark },
	{ name: 'icon-512.png', size: 512, svg: mark },
	{ name: 'maskable-192.png', size: 192, svg: maskableMark },
	{ name: 'maskable-512.png', size: 512, svg: maskableMark },
	{ name: 'apple-touch-icon.png', size: 180, svg: squareMark }
];

const browser = await chromium.launch();
for (const { name, size, svg } of icons) {
	const page = await browser.newPage({ viewport: { width: size, height: size } });
	await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
	await page.screenshot({ path: path.join(publicDir, 'icons', name), omitBackground: true });
	await page.close();
}
await browser.close();
