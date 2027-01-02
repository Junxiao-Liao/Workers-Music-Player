import { expect, type Page } from '@playwright/test';
import { addSessionCookies, apiUrl, defaultTenantId, uploadTracks, type Track } from './api';

const storageKey = 'workers-music-player-player';

export const audioOf = (page: Page) => page.locator('audio');
export const playerBarOf = (page: Page) => page.getByRole('region', { name: 'Player' });
export const queuePanelOf = (page: Page) => page.getByRole('complementary', { name: 'Queue' });
export const queueRowOf = (page: Page, song: Track) => queuePanelOf(page).getByRole('listitem').filter({ hasText: song.title });
export const control = (page: Page, name: string) => playerBarOf(page).getByRole('button', { name, exact: true });

export const titlesOf = (songs: readonly Track[]) => songs.map(({ title }) => title);

export async function uploadSongs(page: Page, names: readonly string[], seconds = 30, libraryId = defaultTenantId): Promise<Track[]> {
	await addSessionCookies(page, 'member');
	await page.request.delete(apiUrl('/api/queue'));
	const stamp = crypto.randomUUID().slice(0, 8);
	return uploadTracks(page.request, names.map((name) => ({ title: `${name} ${stamp}`, artist: 'Queue Artist', seconds })), libraryId);
}

export async function queueOnServer(page: Page, songs: readonly Track[]) {
	const added = await page.request.post(apiUrl('/api/queue/items'), { data: { trackIds: songs.map(({ id }) => id) } });
	expect(added.status(), await added.text()).toBe(201);
	const { items } = (await (await page.request.get(apiUrl('/api/queue'))).json()) as { items: { id: string }[] };
	const current = await page.request.patch(apiUrl(`/api/queue/items/${items[0]!.id}`), { data: { isCurrent: true } });
	expect(current.status(), await current.text()).toBe(200);
}

export async function openQueue(page: Page) {
	await page.goto('/library');
	await control(page, 'Queue').click();
	await expect(queuePanelOf(page).getByRole('listitem').first()).toBeVisible();
}

export async function startPlaying(page: Page) {
	await control(page, 'Play').click();
	await expectPlaying(page);
}

export async function expectPlaying(page: Page) {
	await expect(audioOf(page)).toHaveJSProperty('paused', false);
	await expect(control(page, 'Pause')).toBeVisible();
}

const rowTexts = (page: Page) =>
	queuePanelOf(page)
		.getByRole('listitem')
		.evaluateAll((rows) =>
			rows
				.sort((left, right) => Number(left.getAttribute('aria-posinset')) - Number(right.getAttribute('aria-posinset')))
				.map((row) => (row as HTMLElement).innerText)
		);

export const shownTitles = async (page: Page, songs: readonly Track[]) =>
	(await rowTexts(page)).map((text) => songs.find(({ title }) => text.includes(title))?.title ?? text);

export async function expectQueue(page: Page, songs: readonly Track[]) {
	await expect.poll(() => shownTitles(page, songs)).toEqual(titlesOf(songs));
	await expect(queuePanelOf(page).getByRole('listitem').first()).toHaveAttribute('aria-current', 'true');
	await expect(audioOf(page)).toHaveAttribute('data-track-id', songs[0]!.id);
}

export async function expectServerQueue(page: Page, songs: readonly Track[]) {
	await expect
		.poll(async () => {
			const { items, currentItemId } = (await (await page.request.get(apiUrl('/api/queue'))).json()) as {
				items: { id: string; track: { title: string } }[];
				currentItemId: string | null;
			};
			return { titles: items.map(({ track }) => track.title), currentFirst: items[0]?.id === currentItemId };
		})
		.toEqual({ titles: titlesOf(songs), currentFirst: true });
}

export async function seekTo(page: Page, seconds: number) {
	await expect.poll(() => audioOf(page).evaluate((element) => (element as HTMLAudioElement).duration)).toBeGreaterThan(0);
	await audioOf(page).evaluate((element, target) => {
		const media = element as HTMLAudioElement;
		media.currentTime = target < 0 ? media.duration + target : target;
	}, seconds);
}

export const finishSong = (page: Page) => seekTo(page, -1);

type OldRepeatMode = 'off' | 'all' | 'one';

export async function leaveUnversionedState(page: Page, songs: readonly Track[], currentIndex: number, repeatMode: OldRepeatMode, shuffle = false) {
	const state = {
		queue: songs.map((track, index) => ({ id: `qi_old-${track.id}-${index}`, track, addedAt: new Date().toISOString() })),
		currentItemId: `qi_old-${songs[currentIndex]!.id}-${currentIndex}`,
		positionMs: 0,
		durationMs: 30_000,
		volume: 1,
		muted: false,
		repeatMode,
		shuffle,
		autoPlayNext: true
	};
	await page.addInitScript(
		([key, value]) => {
			if (localStorage.getItem(key!) === null) localStorage.setItem(key!, value!);
		},
		[storageKey, JSON.stringify({ state, version: 0 })]
	);
}
