import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { createFixtures, type Fixtures } from './fixtures';
import { startRangeServer, type RangeServer } from './range-server';

const frontendRoot = path.resolve(import.meta.dirname, '../../../../frontend');

export type Workbench = {
	directory: string;
	fixtures: Fixtures;
	server: RangeServer;
	close: () => Promise<void>;
};

export type Conversion = {
	file: { path: string; url: string; name: string; type: string };
	cover: { path: string; contentType: string; width: number; height: number } | null;
	song: {
		contentType: string;
		duration: number;
		originalSize: number;
		size: number;
		originalSha256: string;
		outcome: { kind: 'converted'; encoder: string } | { kind: 'remuxed'; reason: string } | { kind: 'kept'; reason: string; tagStripping: string };
		verification: string;
		tags: Record<string, unknown>;
	};
	progress: { phase: string; fraction: number }[];
	elapsed: number;
};

export type Attempt = { ok: true; conversion: Conversion } | { ok: false; kind: string; elapsed: number };

export type AttemptOptions = { codecs?: 'auto' | 'bundled'; cancelAt?: number };

type InPageHarness = {
	convert: (options: AttemptOptions) => Promise<{
		result:
			| { ok: true; song: Conversion['song'] & { file: File; cover: (Conversion['cover'] & { blob: Blob }) | null } }
			| { ok: false; failure: { kind: string } };
		progress: Conversion['progress'];
		elapsed: number;
	}>;
};

export const openWorkbench = async (): Promise<Workbench> => {
	const directory = mkdtempSync(path.join(tmpdir(), 'workers-music-player-conversion-'));
	execFileSync(
		'npx',
		['vite', 'build', '--config', 'harness/audio-conversion/vite.config.ts', '--outDir', directory, '--emptyOutDir', '--logLevel', 'warn'],
		{ cwd: frontendRoot, stdio: 'inherit' }
	);
	mkdirSync(path.join(directory, 'outputs'));
	const server = await startRangeServer(directory);
	return {
		directory,
		fixtures: createFixtures(directory),
		server,
		close: async () => {
			await server.close();
			rmSync(directory, { recursive: true, force: true });
		}
	};
};

export const attemptConversion = async (
	page: Page,
	workbench: Workbench,
	source: string,
	options: AttemptOptions = {}
): Promise<Attempt> => {
	await page.goto(`${workbench.server.origin}/index.html`);
	await page.getByLabel('Song').setInputFiles(source);
	const attempt = await page.evaluate(async (request) => {
		const { harness } = window as unknown as { harness: InPageHarness };
		const encode = (blob: Blob): Promise<string> =>
			new Promise((resolve, reject) => {
				const reader = new FileReader();
				reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
				reader.onerror = () => reject(new Error('Unreadable output'));
				reader.readAsDataURL(blob);
			});
		const { result, progress, elapsed } = await harness.convert(request);
		if (!result.ok) return { ok: false as const, kind: result.failure.kind, elapsed };
		const { file, cover, ...song } = result.song;
		return {
			ok: true as const,
			song,
			progress,
			elapsed,
			file: { name: file.name, type: file.type, content: await encode(file) },
			cover: cover && {
				contentType: cover.contentType,
				width: cover.width,
				height: cover.height,
				content: await encode(cover.blob)
			}
		};
	}, options);
	if (!attempt.ok) return attempt;
	const { file, cover, song, progress, elapsed } = attempt;
	const id = createHash('sha256').update(file.content).digest('hex').slice(0, 12);
	const save = (name: string, content: string): string => {
		const target = path.join(workbench.directory, 'outputs', name);
		writeFileSync(target, Buffer.from(content, 'base64'));
		return target;
	};
	const savedName = `${id}${path.extname(file.name)}`;
	return {
		ok: true,
		conversion: {
			song,
			progress,
			elapsed,
			file: {
				path: save(savedName, file.content),
				url: `${workbench.server.origin}/outputs/${savedName}`,
				name: file.name,
				type: file.type
			},
			cover: cover && {
				path: save(`${id}-cover.jpg`, cover.content),
				contentType: cover.contentType,
				width: cover.width,
				height: cover.height
			}
		}
	};
};

export const convertFixture = async (
	page: Page,
	workbench: Workbench,
	source: string,
	options: AttemptOptions = {}
): Promise<Conversion> => {
	const attempt = await attemptConversion(page, workbench, source, options);
	if (!attempt.ok) throw new Error(`Conversion of ${path.basename(source)} failed: ${attempt.kind}`);
	return attempt.conversion;
};

export const sha256OfFile = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex');
