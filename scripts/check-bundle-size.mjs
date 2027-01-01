import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { gzipSync } from 'node:zlib';

const limitKb = Number(process.argv[2]);
const dist = path.resolve('frontend/dist');
const assets = (await readdir(path.join(dist, 'assets'))).filter((file) => file.endsWith('.js'));
const read = (file) => readFile(path.join(dist, 'assets', file), 'utf8');
const html = await readFile(path.join(dist, 'index.html'), 'utf8');

const named = (name) => assets.filter((file) => file.startsWith(`${name}-`));
const entries = [...html.matchAll(/<script[^>]+src="\/assets\/([^"]+\.js)"/g)].map(([, file]) => file);
const pages = ['AppShell', 'HomePage'].map(named);
const languages = ['en', 'zh'].map(named);

const importedBy = (source) =>
	[...source.matchAll(/(?:from|import)\s*["']\.\/([^"']+\.js)["']/g)].map(([, file]) => file);

const collect = async (pending, found = new Map()) => {
	const [file, ...rest] = pending;
	if (file === undefined) return found;
	if (found.has(file)) return collect(rest, found);
	const source = await read(file);
	return collect([...rest, ...importedBy(source)], new Map([...found, [file, source]]));
};

const kilobytes = (source) => gzipSync(source).length / 1000;
const scripts = await collect([...entries, ...pages.flat()]);
const languageSizes = await Promise.all(languages.flat().map(async (file) => kilobytes(await read(file))));
const totalKb = [...scripts.values()].reduce((sum, source) => sum + kilobytes(source), 0) + Math.max(...languageSizes);
const recognised = entries.length > 0 && [...pages, ...languages].every((files) => files.length === 1);

console.log(`JavaScript to show Home: ${totalKb.toFixed(1)} KB gzipped in ${scripts.size + 1} files, limit ${limitKb} KB`);
if (!recognised || !(totalKb <= limitKb)) process.exitCode = 1;
