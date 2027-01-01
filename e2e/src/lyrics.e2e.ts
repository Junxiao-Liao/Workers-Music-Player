import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, uploadTracks, type Track } from './helpers/api';

type SongInput = Parameters<typeof uploadTracks>[1][number];

type Card = { title: string; artist: string; album: string; artwork: string[] };

type Instruments = {
	cards: Card[];
	positions: number;
	wakeLocks: { requested: number; held: number };
};

declare global {
	interface Window {
		instruments: Instruments;
	}
}

const audioOf = (page: Page) => page.locator('audio');
const playerOf = (page: Page) => page.getByRole('dialog');
const lineOf = (page: Page, text: string | RegExp) => playerOf(page).getByRole('button', { name: text });
const currentLine = (page: Page) => playerOf(page).locator('button[aria-current="true"]');
const cardOf = (page: Page) => page.evaluate(() => ({ title: navigator.mediaSession.metadata?.title, artist: navigator.mediaSession.metadata?.artist }));
const instrumentsOf = (page: Page) => page.evaluate(() => window.instruments);

const seekAudio = (page: Page, seconds: number) =>
	audioOf(page).evaluate((element, target) => {
		(element as HTMLAudioElement).currentTime = target;
	}, seconds);

const setHidden = (page: Page, hidden: boolean) =>
	page.evaluate((value) => {
		Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
		Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (value ? 'hidden' : 'visible') });
		document.dispatchEvent(new Event('visibilitychange'));
	}, hidden);

async function instrument(page: Page) {
	await page.addInitScript(() => {
		window.instruments = { cards: [], positions: 0, wakeLocks: { requested: 0, held: 0 } };
		const metadata = Object.getOwnPropertyDescriptor(MediaSession.prototype, 'metadata');
		Object.defineProperty(MediaSession.prototype, 'metadata', {
			configurable: true,
			get() {
				return metadata?.get?.call(this) as MediaMetadata | null;
			},
			set(value: MediaMetadata | null) {
				if (value) {
					const { title, artist, album, artwork } = value;
					window.instruments.cards.push({ title, artist, album, artwork: artwork.map(({ src }) => src) });
				}
				metadata?.set?.call(this, value);
			}
		});
		const setPositionState = MediaSession.prototype.setPositionState;
		MediaSession.prototype.setPositionState = function (state) {
			window.instruments.positions += 1;
			setPositionState.call(this, state);
		};
		Object.defineProperty(navigator, 'wakeLock', {
			configurable: true,
			value: {
				request: () => {
					window.instruments.wakeLocks.requested += 1;
					window.instruments.wakeLocks.held += 1;
					const sentinel = {
						released: false,
						release: () => {
							if (!sentinel.released) window.instruments.wakeLocks.held -= 1;
							sentinel.released = true;
							return Promise.resolve();
						}
					};
					return Promise.resolve(sentinel);
				}
			}
		});
	});
}

async function addSongs(page: Page, songs: SongInput[]): Promise<Track[]> {
	await instrument(page);
	await authenticatePage(page, 'member');
	await page.request.delete(apiUrl('/api/queue'));
	return uploadTracks(page.request, songs);
}

async function queueSongs(page: Page, songs: SongInput[]): Promise<Track[]> {
	const tracks = await addSongs(page, songs);
	const added = await page.request.post(apiUrl('/api/queue/items'), { data: { trackIds: tracks.map(({ id }) => id) } });
	expect(added.status(), await added.text()).toBe(201);
	const { items } = (await (await page.request.get(apiUrl('/api/queue'))).json()) as { items: { id: string }[] };
	const current = await page.request.patch(apiUrl(`/api/queue/items/${items[0]!.id}`), { data: { isCurrent: true } });
	expect(current.status(), await current.text()).toBe(200);
	return tracks;
}

const cardsFor = async (page: Page, song: Track) => (await instrumentsOf(page)).cards.filter(({ title }) => title === song.title);

async function playFromSongs(page: Page, stamp: string, song: Track) {
	await page.goto('/library');
	await page.getByLabel('Search songs').fill(stamp);
	await expect(page.getByRole('button', { name: new RegExp(stamp) }).first()).toHaveText(new RegExp(song.title));
	await page.getByRole('button', { name: song.title }).first().click();
	await expect(audioOf(page)).toHaveJSProperty('paused', false);
}

async function startPlaying(page: Page, song: Track) {
	await page.goto('/playlists');
	const bar = page.getByRole('region', { name: 'Player' });
	await expect(bar.getByText(song.title)).toBeVisible();
	await bar.getByRole('button', { name: 'Play', exact: true }).click();
	await expect(audioOf(page)).toHaveJSProperty('paused', false);
	await expect.poll(() => audioOf(page).evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeGreaterThan(0);
}

async function openLyrics(page: Page) {
	await page.getByRole('region', { name: 'Player' }).getByRole('button', { name: 'Open player' }).click();
	await playerOf(page).getByRole('button', { name: 'Lyrics', exact: true }).click();
}

async function playWithLyrics(page: Page, lyricsLrc: string, seconds = 60) {
	const [song] = await queueSongs(page, [{ title: `Lyrics ${crypto.randomUUID().slice(0, 8)}`, artist: 'Lyrics Artist', seconds, lyricsLrc }]);
	await startPlaying(page, song!);
	await openLyrics(page);
	return song!;
}

async function capture(page: Page, name: string) {
	const directory = process.env.VISUAL_AUDIT_DIR;
	if (!directory) return;
	mkdirSync(directory, { recursive: true });
	await page.waitForTimeout(700);
	await page.screenshot({ path: path.join(directory, `${name}.png`) });
}

const verse = (count: number, everySeconds: number) =>
	Array.from({ length: count }, (_, index) => {
		const seconds = index * everySeconds;
		return `[${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}.00]Verse line number ${index + 1}`;
	}).join('\n');

test('every common LRC form is read as lines at the right time', async ({ page }) => {
	await playWithLyrics(
		page,
		[
			'\uFEFF[ti:Song title tag]',
			'[ar:Artist tag]',
			'[offset:+1000]',
			'[00:03.00][00:41.00]Chorus comes twice',
			'[00:07.5]<00:07.50>Word <00:08.00>by <00:08.40>word',
			'[00:11.00]Original words',
			'[00:15.250]明天 会 更好',
			'[00:11.00]翻译的歌词'
		].join('\r\n')
	);
	await expect(lineOf(page, 'Chorus comes twice')).toHaveCount(2);
	await expect(lineOf(page, 'Word by word')).toBeVisible();
	await expect(lineOf(page, /Original words\s*翻译的歌词/)).toHaveCount(1);
	await expect(playerOf(page).getByText(/tag|offset|<00|\[00/)).toHaveCount(0);

	await lineOf(page, 'Word by word').click();
	await expect.poll(() => audioOf(page).evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(6.5);
	expect(await audioOf(page).evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeLessThan(8.5);
	await expect(currentLine(page)).toHaveText('Word by word');
	await seekAudio(page, 10.1);
	await expect(currentLine(page)).toContainText('Original words');
	await expect.poll(async () => (await cardOf(page)).artist).toBe('Original words');
	await seekAudio(page, 14.4);
	await expect(currentLine(page)).toHaveText('明天 会 更好');
	await seekAudio(page, 40.2);
	await expect(currentLine(page)).toHaveText('Chorus comes twice');
});

test('lyrics without timings read as plain text and leave the artist on the card', async ({ page }) => {
	const song = await playWithLyrics(page, '[ar:Hidden tag]\r\nA plain first line\r\n\r\n第二段歌词');
	const text = playerOf(page).getByRole('region', { name: 'Lyrics' });
	await expect(text).toContainText('A plain first line');
	await expect(text).toContainText('第二段歌词');
	await expect(text).not.toContainText('Hidden tag');
	await expect.poll(() => cardOf(page)).toEqual({ title: song.title, artist: 'Lyrics Artist' });
});

test('line changes land on time instead of waiting for the next timeupdate', async ({ page }) => {
	await playWithLyrics(page, verse(30, 1));
	const lateness = await playerOf(page).evaluate(
		(dialog) =>
			new Promise<number[]>((resolve) => {
				const audio = document.querySelector('audio');
				const samples: number[] = [];
				const observer = new MutationObserver((changes) => {
					if (!changes.some(({ target }) => (target as Element).getAttribute('aria-current'))) return;
					samples.push((audio?.currentTime ?? 0) % 1);
					if (samples.length < 6) return;
					observer.disconnect();
					resolve(samples.slice(1));
				});
				observer.observe(dialog, { subtree: true, attributeFilter: ['aria-current'] });
			})
	);
	const offsets = lateness.map((value) => Math.min(value, 1 - value)).sort((a, b) => a - b);
	expect(offsets[Math.floor(offsets.length / 2)], JSON.stringify(lateness)).toBeLessThan(0.12);
});

test('the view follows the song, lets go when scrolled and comes back on request', async ({ page }) => {
	await playWithLyrics(page, verse(30, 2));
	await seekAudio(page, 30.5);
	await expect(currentLine(page)).toHaveText('Verse line number 16');
	await expect(currentLine(page)).toBeInViewport({ ratio: 1 });
	const back = playerOf(page).getByRole('button', { name: 'Current line' });
	await expect(back).toHaveCount(0);

	await currentLine(page).hover();
	await page.mouse.wheel(0, 60);
	await page.waitForTimeout(400);
	await expect(back).toHaveCount(0);
	await page.mouse.wheel(0, 4_000);
	await expect(lineOf(page, 'Verse line number 30')).toBeInViewport();
	await expect(back).toBeVisible();
	await seekAudio(page, 6.5);
	await expect(currentLine(page)).toHaveText('Verse line number 4');
	await expect(currentLine(page)).not.toBeInViewport();
	await back.click();
	await expect(currentLine(page)).toBeInViewport({ ratio: 1 });
	await expect(back).toHaveCount(0);

	await currentLine(page).hover();
	await page.mouse.wheel(0, 4_000);
	await lineOf(page, 'Verse line number 29').click();
	await expect(currentLine(page)).toHaveText('Verse line number 29');
	await expect(back).toHaveCount(0);
});

test('tapping a line of a paused song plays from there', async ({ page }) => {
	await playWithLyrics(page, '[00:00.00]Opening\n[00:20.00]Later');
	await playerOf(page).getByRole('button', { name: 'Pause', exact: true }).click();
	await expect(audioOf(page)).toHaveJSProperty('paused', true);
	await lineOf(page, 'Later').click();
	await expect(audioOf(page)).toHaveJSProperty('paused', false);
	await expect(currentLine(page)).toHaveText('Later');
});

test('the full player opens on the view chosen last', async ({ page }) => {
	await playWithLyrics(page, '[00:00.00]Remembered line');
	await expect(lineOf(page, 'Remembered line')).toBeVisible();
	await playerOf(page).getByRole('button', { name: 'Close player' }).click();
	await expect(playerOf(page)).toBeHidden();
	await page.reload();
	await page.getByRole('region', { name: 'Player' }).getByRole('button', { name: 'Open player' }).click();
	await expect(lineOf(page, 'Remembered line')).toBeVisible();
});

test('the now-playing card carries the sung line and is written only when it changes', async ({ page }) => {
	const [song] = await queueSongs(page, [
		{ title: `Card ${Date.now()}`, artist: 'Card Artist', album: 'Card Album', seconds: 60, lyricsLrc: '[00:01.00]First sung\n[00:05.00]Second sung\n[00:09.00]\n[00:30.00]After the gap\n[00:30.00]间奏之后' }
	]);
	await startPlaying(page, song!);
	const artist = async () => (await cardOf(page)).artist;
	await expect.poll(artist).toBe('First sung');
	expect((await cardOf(page)).title).toBe(song!.title);
	await expect.poll(artist, { timeout: 8_000 }).toBe('Second sung');
	const midLine = await instrumentsOf(page);
	await page.waitForTimeout(1_500);
	const later = await instrumentsOf(page);
	expect(later.cards).toHaveLength(midLine.cards.length);
	expect(later.positions).toBe(midLine.positions);

	await expect.poll(artist, { timeout: 8_000 }).toBe('Card Artist');
	const cards = await cardsFor(page, song!);
	expect(cards.map((card) => card.artist)).toEqual(['Card Artist', 'First sung', 'Second sung', 'Card Artist']);
	expect(new Set(cards.map(({ title, album, artwork }) => JSON.stringify([title, album, artwork]))).size).toBe(1);

	await seekAudio(page, 31);
	await expect.poll(artist).toBe('After the gap');
	await page.getByRole('region', { name: 'Player' }).getByRole('button', { name: 'Pause', exact: true }).click();
	await expect.poll(artist).toBe('Card Artist');
	await page.getByRole('region', { name: 'Player' }).getByRole('button', { name: 'Play', exact: true }).click();
	await expect.poll(artist).toBe('After the gap');
});

test('the card keeps the artist when lock screen lyrics are switched off on this device', async ({ page }) => {
	const [song] = await queueSongs(page, [{ title: `Switched ${Date.now()}`, artist: 'Switched Artist', seconds: 30, lyricsLrc: '[00:00.00]Never on the card' }]);
	await page.evaluate(() => localStorage.setItem('workers-music-player-lock-screen-lyrics', JSON.stringify({ state: { enabled: false }, version: 0 })));
	await startPlaying(page, song!);
	await openLyrics(page);
	await expect(currentLine(page)).toHaveText('Never on the card');
	await page.waitForTimeout(1_000);
	expect((await cardsFor(page, song!)).map(({ artist }) => artist)).toEqual(['Switched Artist']);
});

test('the next song brings its lyrics along while the page is hidden', async ({ page }) => {
	const stamp = String(Date.now());
	const [second, first] = await addSongs(page, [
		{ title: `Handoff Two ${stamp}`, artist: 'Second Artist', seconds: 30, lyricsLrc: '[00:00.00]Line of the second\n[00:04.00]Another of the second' },
		{ title: `Handoff One ${stamp}`, artist: 'Handoff Artist', seconds: 12, lyricsLrc: '[00:00.00]Line of the first' }
	]);
	const nextLyrics = page.waitForResponse((response) => new URL(response.url()).pathname === `/api/tracks/${second!.id}`);
	await playFromSongs(page, stamp, first!);
	await nextLyrics;
	await expect.poll(() => cardOf(page)).toEqual({ title: first!.title, artist: 'Line of the first' });
	await page.route(/\/api\/tracks\/[^/]+$/, (route) => route.abort());
	await setHidden(page, true);
	await seekAudio(page, 11);
	await expect.poll(() => cardOf(page), { timeout: 10_000 }).toEqual({ title: second!.title, artist: 'Line of the second' });
	await expect.poll(() => cardOf(page), { timeout: 10_000 }).toEqual({ title: second!.title, artist: 'Another of the second' });
	await expect(audioOf(page)).toHaveJSProperty('paused', false);
});

test('unreachable lyrics leave playback alone and can be retried', async ({ page }) => {
	const stamp = String(Date.now());
	const [song] = await addSongs(page, [{ title: `Unreachable ${stamp}`, artist: 'Steady Artist', seconds: 30, lyricsLrc: '[00:00.00]Finally here' }]);
	const detail = new RegExp(`/api/tracks/${song!.id}$`);
	await page.route(detail, (route) => route.fulfill({ status: 500, json: { error: { code: 'down', message: 'Down' } } }));
	await playFromSongs(page, stamp, song!);
	await expect.poll(() => cardOf(page)).toEqual({ title: song!.title, artist: 'Steady Artist' });
	await openLyrics(page);
	await expect(playerOf(page).getByRole('alert')).toContainText("Couldn't load lyrics");
	const retry = playerOf(page).getByRole('button', { name: 'Retry' });
	await expect(retry).toBeVisible();
	await expect(audioOf(page)).toHaveJSProperty('paused', false);
	await page.unroute(detail);
	await retry.click();
	await expect(lineOf(page, 'Finally here')).toBeVisible();
	await expect.poll(async () => (await cardOf(page)).artist).toBe('Finally here');
});

test('the screen stays awake only while lyrics are open and playing', async ({ page }) => {
	const held = async () => (await instrumentsOf(page)).wakeLocks.held;
	const [song] = await queueSongs(page, [{ title: `Awake ${Date.now()}`, seconds: 60, lyricsLrc: '[00:00.00]Stay awake' }]);
	await startPlaying(page, song!);
	expect((await instrumentsOf(page)).wakeLocks.requested).toBe(0);
	await openLyrics(page);
	await expect.poll(held).toBe(1);
	await setHidden(page, true);
	await expect.poll(held).toBe(0);
	await setHidden(page, false);
	await expect.poll(held).toBe(1);
	await playerOf(page).getByRole('button', { name: 'Pause', exact: true }).click();
	await expect.poll(held).toBe(0);
	await playerOf(page).getByRole('button', { name: 'Play', exact: true }).click();
	await expect.poll(held).toBe(1);
	await playerOf(page).getByRole('button', { name: 'Lyrics', exact: true }).click();
	await expect.poll(held).toBe(0);
});

const showcase = [
	'[00:00.00]Ohh, can’t anybody see',
	'[00:00.00]哦 难道没有人看见',
	'[00:06.00]We’ve got a war to fight',
	'[00:06.00]我们有一场仗要打',
	'[00:12.00]Never found our way, regardless of what they say about the long road that keeps on winding',
	'[00:12.00]从未找到我们的路 无论他们如何评说这条蜿蜒不尽的长路',
	'[00:20.00]How can it feel this wrong',
	'[00:20.00]怎会感觉如此错误',
	'[00:26.00]From this moment',
	'[00:26.00]从这一刻起',
	'[00:31.00]',
	'[00:50.00]Storm in the morning light',
	'[00:50.00]晨光中的风暴',
	'[00:55.00]I feel no more can I say'
].join('\n');

const screens = {
	desktop: { width: 1440, height: 900 },
	phone: { width: 390, height: 844 },
	narrow: { width: 320, height: 640 },
	landscape: { width: 844, height: 390 }
} as const;

for (const colorScheme of ['dark', 'light'] as const) {
	test(`lyrics own the screen on every size in ${colorScheme} mode`, async ({ page }) => {
		await page.emulateMedia({ colorScheme });
		const plain = 'Slow down, slow down\n让我把这一句慢慢唱完\n\nThe room is quiet and the record keeps on turning long after everybody has gone home\n\n夜深了 灯还亮着\n我们还在听';
		const [timed, untimed] = await queueSongs(page, [
			{ title: `Roads and everything beyond them ${crypto.randomUUID().slice(0, 4)}`, artist: 'Portishead', album: 'Dummy', seconds: 60, lyricsLrc: showcase },
			{ title: 'Plain', artist: '王菲', album: '寓言', seconds: 60, lyricsLrc: plain }
		]);
		await startPlaying(page, timed!);
		await openLyrics(page);
		for (const [name, viewport] of Object.entries(screens)) {
			await page.setViewportSize(viewport);
			await seekAudio(page, 13);
			await expect(currentLine(page)).toContainText('Never found our way');
			await expect(currentLine(page)).toBeInViewport({ ratio: 1 });
			await expect(playerOf(page).getByRole('button', { name: 'Pause', exact: true })).toBeInViewport({ ratio: 1 });
			await expect(playerOf(page).getByRole('heading', { name: timed!.title })).toBeInViewport();
			expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
			await capture(page, `lyrics-${name}-${colorScheme}`);
		}
		for (const name of ['desktop', 'phone'] as const) {
			await page.setViewportSize(screens[name]);
			await seekAudio(page, 32);
			await expect(currentLine(page)).toHaveCount(0);
			await capture(page, `lyrics-gap-${name}-${colorScheme}`);
		}
		await page.setViewportSize(screens.desktop);
		await playerOf(page).getByRole('button', { name: 'Next', exact: true }).click();
		await expect(playerOf(page).getByText('让我把这一句慢慢唱完')).toBeVisible();
		await expect(playerOf(page).getByRole('heading', { name: untimed!.title })).toBeVisible();
		await capture(page, `lyrics-plain-desktop-${colorScheme}`);
		await page.setViewportSize(screens.phone);
		await capture(page, `lyrics-plain-phone-${colorScheme}`);
	});
}
