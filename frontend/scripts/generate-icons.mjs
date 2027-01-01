import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const publicDir = path.resolve(import.meta.dirname, '../public');
const mark = await readFile(path.join(publicDir, 'brand.svg'), 'utf8');
const squareMark = mark.replace(' rx="116"', '');
const maskableMark = squareMark.replace('viewBox="0 0 512 512"', 'viewBox="-48 -48 608 608"').replace('width="512" height="512"', 'x="-48" y="-48" width="608" height="608"');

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
