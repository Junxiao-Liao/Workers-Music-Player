import path from 'node:path';
import { chromium, expect, test } from '@playwright/test';
import { analysisRate, decodedAudioHash, decodeErrors, decodePcm, probe } from './helpers/audio-conversion/ffmpeg';
import { fixtureDuration, sizeOf, type Fixtures } from './helpers/audio-conversion/fixtures';
import {
	attemptConversion,
	convertFixture,
	openWorkbench,
	sha256OfFile,
	type Conversion,
	type Workbench
} from './helpers/audio-conversion/harness';
import { levelOf, matchSignal } from './helpers/audio-conversion/signal';

let workbench: Workbench;

test.beforeAll(async () => {
	workbench = await openWorkbench();
});

test.afterAll(() => workbench.close());

const expectFaithfulOpus = (source: string, { file, song }: Conversion, channels: 1 | 2): void => {
	const reference = decodePcm(source, channels).subarray(0, fixtureDuration * analysisRate * channels);
	const untrimmed = decodePcm(file.path, channels);
	const output = untrimmed.subarray(0, Math.round(song.duration * analysisRate) * channels);
	const { streams, format } = probe(file.path);
	expect(decodeErrors(file.path)).toBe('');
	expect(streams).toHaveLength(1);
	expect(streams[0]).toMatchObject({ codec_name: 'opus', sample_rate: '48000', channels });
	expect(Math.abs(Number(format.duration) - song.duration)).toBeLessThan(0.001);
	expect(output.length).toBe(reference.length);
	expect((untrimmed.length - output.length) / channels).toBeLessThan(960);
	expect(song.duration).toBe(fixtureDuration);

	const mono = (signal: Float32Array): Float32Array =>
		signal.filter((_, index) => index % channels === 0);
	const [left, convertedLeft] = [mono(reference), mono(output)];
	for (const start of [0, 120_000, left.length - 24_000]) {
		const match = matchSignal(left, convertedLeft, start);
		expect(Math.abs(match.lag)).toBeLessThanOrEqual(1);
		expect(match.correlation).toBeGreaterThan(0.95);
	}
	for (const start of [0, left.length - 480]) {
		const ratio = levelOf(convertedLeft, start, 480) / levelOf(left, start, 480);
		expect(ratio).toBeGreaterThan(0.6);
		expect(ratio).toBeLessThan(1.6);
	}
};

const conversions: { fixture: keyof Fixtures; channels: 1 | 2 }[] = [
	{ fixture: 'wav44Stereo', channels: 2 },
	{ fixture: 'wav48Mono', channels: 1 },
	{ fixture: 'wav96Stereo', channels: 2 },
	{ fixture: 'flacTagged', channels: 2 },
	{ fixture: 'mp3High', channels: 2 },
	{ fixture: 'm4aHigh', channels: 2 }
];

for (const codecs of ['auto', 'bundled'] as const) {
	for (const { fixture, channels } of conversions) {
		test(`${fixture} becomes a smaller Opus song through the ${codecs} encoder`, async ({ page }) => {
			const source = workbench.fixtures[fixture];
			const conversion = await convertFixture(page, workbench, source, { codecs });
			const { song, file, progress } = conversion;
			expect(song.outcome).toEqual({ kind: 'converted', encoder: codecs === 'auto' ? 'native' : 'bundled' });
			expect(song).toMatchObject({
				contentType: 'audio/mp4',
				verification: 'decoded',
				originalSize: sizeOf(source),
				size: sizeOf(file.path),
				originalSha256: sha256OfFile(source)
			});
			expect(file.name).toBe(`${path.parse(source).name}.m4a`);
			expect(song.size).toBeLessThan(song.originalSize * 0.75);
			expect((song.size * 8) / song.duration).toBeLessThan(165_000);
			expectFaithfulOpus(source, conversion, channels);
			const fractions = progress.map(({ fraction }) => fraction);
			expect(fractions).toEqual([...fractions].sort((a, b) => a - b));
			expect(fractions.at(-1)).toBe(1);
			expect(new Set(progress.map(({ phase }) => phase))).toEqual(new Set(['reading', 'converting', 'verifying']));
		});
	}
}

for (const fixture of ['flacTagged', 'mp3High', 'm4aHigh', 'mp3Low', 'm4aLow'] as const) {
	test(`${fixture} yields its tags and a resized cover outside the audio`, async ({ page }) => {
		const { song, cover, file } = await convertFixture(page, workbench, workbench.fixtures[fixture]);
		expect(song.tags).toEqual({
			title: 'Harbour Lights',
			artists: ['Test Ensemble'],
			album: 'Synthetic Evenings',
			trackNumber: 7,
			year: 2019,
			genre: 'Ambient',
			lyrics: expect.stringContaining('Second line') as unknown
		});
		expect(cover).toMatchObject({ contentType: 'image/jpeg', width: 640, height: 457 });
		expect(probe(cover?.path ?? '').streams[0]).toMatchObject({ codec_name: 'mjpeg', width: 640, height: 457 });
		const { streams, format } = probe(file.path);
		expect(streams.map(({ codec_type }) => codec_type)).toEqual(['audio']);
		expect(Object.keys(format.tags ?? {})).not.toEqual(expect.arrayContaining(['title']));
		expect(JSON.stringify(format.tags ?? {})).not.toContain('Harbour');
	});
}

for (const fixture of ['mp3Low', 'm4aLow'] as const) {
	test(`${fixture} keeps its audio bit for bit and loses only its tags`, async ({ page }) => {
		const source = workbench.fixtures[fixture];
		const { song, file } = await convertFixture(page, workbench, source);
		expect(song.outcome).toEqual({ kind: 'kept', reason: 'already-small', tagStripping: 'stripped' });
		expect(song.verification).toBe('decoded');
		expect(song.size).toBeLessThan(song.originalSize);
		expect(song.originalSha256).toBe(sha256OfFile(source));
		expect(decodedAudioHash(file.path)).toBe(decodedAudioHash(source));
		expect(decodeErrors(file.path)).toBe('');
		expect(Math.abs(song.duration - fixtureDuration)).toBeLessThan(0.03);
	});
}

for (const { fixture, tolerance } of [
	{ fixture: 'oggOpus', tolerance: 0.001 },
	{ fixture: 'webmOpus', tolerance: 0.021 }
] as const) {
	test(`${fixture} moves its Opus packets into MP4 without encoding them again`, async ({ page }) => {
		const source = workbench.fixtures[fixture];
		const { song, file } = await convertFixture(page, workbench, source);
		expect(song.outcome).toEqual({ kind: 'remuxed', reason: 'already-small' });
		expect(song).toMatchObject({ contentType: 'audio/mp4', verification: 'decoded', originalSha256: sha256OfFile(source) });
		expect(song.tags).toMatchObject({ title: 'Harbour Lights', artists: ['Test Ensemble'], album: 'Synthetic Evenings' });
		expect(file.name).toBe('small.m4a');
		expect(probe(file.path).format.format_name).toContain('mp4');
		expect(probe(file.path).streams).toEqual([expect.objectContaining({ codec_name: 'opus', channels: 2 })]);
		expect(decodeErrors(file.path)).toBe('');
		expect(Math.abs(song.duration - fixtureDuration)).toBeLessThanOrEqual(tolerance);
		const [original, moved] = [decodePcm(source, 2), decodePcm(file.path, 2)];
		const shared = fixtureDuration * analysisRate * 2;
		expect(original.length).toBeGreaterThanOrEqual(shared);
		expect(Buffer.from(moved.buffer, 0, shared * 4).equals(Buffer.from(original.buffer, 0, shared * 4))).toBe(true);
	});
}

test('a small Ogg Vorbis song is converted because Safari cannot stream Ogg', async ({ page }) => {
	const source = workbench.fixtures.oggVorbis;
	const { song, file } = await convertFixture(page, workbench, source);
	expect(song.outcome).toEqual({ kind: 'converted', encoder: 'native' });
	expect(song.contentType).toBe('audio/mp4');
	expect(probe(file.path).streams).toEqual([expect.objectContaining({ codec_name: 'opus', channels: 2 })]);
	expect(Math.abs(song.duration - fixtureDuration)).toBeLessThan(0.03);
});

test('a song that conversion would not shrink is returned unchanged', async ({ page }) => {
	const source = workbench.fixtures.wavTiny;
	const { song, file } = await convertFixture(page, workbench, source);
	expect(song.outcome).toEqual({
		kind: 'kept',
		reason: 'conversion-not-smaller',
		tagStripping: 'unsafe-for-format'
	});
	expect(sha256OfFile(file.path)).toBe(sha256OfFile(source));
	expect(song.contentType).toBe('audio/wav');
});

test('unreadable, damaged and truncated songs are refused', async ({ page }) => {
	const kinds = [];
	for (const fixture of ['garbage', 'flacDamaged', 'flacTruncated', 'wavTruncated'] as const) {
		const attempt = await attemptConversion(page, workbench, workbench.fixtures[fixture]);
		kinds.push(attempt.ok ? 'accepted' : attempt.kind);
	}
	expect(kinds).toEqual(['corrupt-audio', 'corrupt-audio', 'corrupt-audio', 'corrupt-audio']);
});

test('cancelling stops the conversion and its worker', async ({ page }) => {
	const attempt = await attemptConversion(page, workbench, workbench.fixtures.wav96Stereo, {
		codecs: 'bundled',
		cancelAt: 0.3
	});
	expect(attempt).toMatchObject({ ok: false, kind: 'cancelled' });
	await expect.poll(() => page.workers().length).toBe(0);
});

for (const fixture of ['wav44Stereo', 'wav48Mono', 'm4aLow', 'oggOpus', 'webmOpus'] as const) {
	test(`${fixture} plays, seeks by range and ends on time`, async ({ page }) => {
		const { file, song } = await convertFixture(page, workbench, workbench.fixtures[fixture]);
		const playback = await page.evaluate(async (url) => {
			const audio = document.querySelector('audio');
			if (!audio) throw new Error('Missing player');
			const next = (type: string) =>
				new Promise<void>((resolve, reject) => {
					audio.addEventListener(type, () => resolve(), { once: true });
					audio.addEventListener('error', () => reject(new Error(audio.error?.message)), { once: true });
				});
			audio.muted = true;
			audio.src = url;
			await next('loadedmetadata');
			const { duration } = audio;
			await audio.play();
			await next('timeupdate');
			const sought = next('seeked');
			audio.currentTime = 6.5;
			await sought;
			const landed = audio.currentTime;
			const started = performance.now();
			await next('ended');
			return { duration, landed, remaining: (performance.now() - started) / 1000, end: audio.currentTime };
		}, file.url);
		expect(Math.abs(playback.duration - song.duration)).toBeLessThan(0.03);
		expect(Math.abs(playback.landed - 6.5)).toBeLessThan(0.3);
		expect(Math.abs(playback.remaining - (song.duration - 6.5))).toBeLessThan(0.7);
		expect(Math.abs(playback.end - song.duration)).toBeLessThan(0.05);
		expect(workbench.server.partialResponses().some((entry) => entry.startsWith(new URL(file.url).pathname))).toBe(true);
	});
}

test('a browser without WebCodecs still converts WAV and keeps compressed songs', async () => {
	const insecureHost = 'no-webcodecs.test';
	const insecureOrigin = workbench.server.origin.replace('127.0.0.1', insecureHost);
	const browser = await chromium.launch({ args: [`--host-resolver-rules=MAP ${insecureHost} 127.0.0.1`] });
	try {
		const page = await browser.newPage();
		const insecureWorkbench = { ...workbench, server: { ...workbench.server, origin: insecureOrigin } };
		const converted = await convertFixture(page, insecureWorkbench, workbench.fixtures.wav44Stereo);
		expect(await page.evaluate(() => typeof AudioEncoder)).toBe('undefined');
		expect(converted.song.outcome).toEqual({ kind: 'converted', encoder: 'bundled' });
		expectFaithfulOpus(workbench.fixtures.wav44Stereo, converted, 2);
		const kept = await convertFixture(page, insecureWorkbench, workbench.fixtures.flacTagged);
		expect(kept.song.outcome).toEqual({ kind: 'kept', reason: 'no-native-decoder', tagStripping: 'stripped' });
		expect(kept.song.verification).toBe('structure-only');
		expect(decodedAudioHash(kept.file.path)).toBe(decodedAudioHash(workbench.fixtures.flacTagged));
	} finally {
		await browser.close();
	}
});
