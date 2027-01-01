import { expect, test, type Page } from '@playwright/test';
import { apiUrl, type Track } from './helpers/api';
import {
	audioOf,
	control,
	expectPlaying,
	expectQueue,
	expectServerQueue,
	finishSong,
	leaveUnversionedState,
	openQueue,
	queueOnServer,
	queuePanelOf,
	queueRowOf,
	seekTo,
	shownTitles,
	startPlaying,
	titlesOf,
	uploadSongs
} from './helpers/queue';

const secondsPlayed = (page: Page) => audioOf(page).evaluate((element) => (element as HTMLAudioElement).currentTime);

async function addFromSongs(page: Page, song: Track, action: 'Play next' | 'Add to queue') {
	await page.getByRole('row').filter({ hasText: song.title }).getByRole('button', { name: 'More actions' }).click();
	await page.getByRole('menuitem', { name: action }).click();
	await expect(page.getByRole('menu')).toHaveCount(0);
}

test('the playing song stays on top while the queue plays round and round', async ({ page }) => {
	const songs = await uploadSongs(page, ['Amber', 'Birch', 'Cedar', 'Dune']);
	const [amber, birch, cedar, dune] = songs as [Track, Track, Track, Track];
	await queueOnServer(page, songs);
	await openQueue(page);
	await startPlaying(page);
	await expectQueue(page, [amber, birch, cedar, dune]);

	await finishSong(page);
	await expectQueue(page, [birch, cedar, dune, amber]);
	await expectPlaying(page);

	await control(page, 'Next').click();
	await expectQueue(page, [cedar, dune, amber, birch]);

	await queueRowOf(page, amber).getByRole('button', { name: amber.title }).first().click();
	await expectQueue(page, [amber, birch, cedar, dune]);
	await expectPlaying(page);

	await seekTo(page, 10);
	await control(page, 'Previous').click();
	await expect.poll(() => secondsPlayed(page)).toBeLessThan(3);
	await expectQueue(page, [amber, birch, cedar, dune]);

	await control(page, 'Previous').click();
	await expectQueue(page, [dune, amber, birch, cedar]);
	await finishSong(page);
	await expectQueue(page, [amber, birch, cedar, dune]);
	await control(page, 'Previous').click();
	await expectQueue(page, [dune, amber, birch, cedar]);
	await expectServerQueue(page, [dune, amber, birch, cedar]);

	await page.reload();
	await control(page, 'Queue').click();
	await expectQueue(page, [dune, amber, birch, cedar]);
});

test('choosing a song in a list puts it on top and the songs before it at the end', async ({ page }) => {
	const songs = await uploadSongs(page, ['Ash', 'Bay', 'Clay']);
	await page.goto('/library');
	for (const { title } of songs) await expect(page.getByRole('button', { name: title })).toBeVisible();
	const listed = (await page.getByRole('row').allInnerTexts()).flatMap((text) => songs.filter(({ title }) => text.includes(title)));
	await page.getByRole('button', { name: listed[1]!.title }).first().click();
	await expectPlaying(page);
	await control(page, 'Queue').click();
	await expect.poll(async () => (await shownTitles(page, songs)).slice(0, 2)).toEqual(titlesOf(listed.slice(1)));
	await control(page, 'Previous').click();
	await expect(audioOf(page)).toHaveAttribute('data-track-id', listed[0]!.id);
	await expect.poll(async () => (await shownTitles(page, songs)).slice(0, 3)).toEqual(titlesOf(listed));
});

test('shuffle shows the order it plays and gives the earlier order back', async ({ page }) => {
	const songs = await uploadSongs(page, ['Ivy', 'Jade', 'Kite', 'Lark', 'Moss', 'Nova', 'Opal', 'Pine', 'Quill']);
	const queued = songs.slice(0, 7);
	const [soon, later] = songs.slice(7) as [Track, Track];
	await queueOnServer(page, queued);
	await openQueue(page);
	await startPlaying(page);
	await control(page, 'Shuffle').click();
	await expect(control(page, 'Shuffle')).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(() => shownTitles(page, songs)).not.toEqual(titlesOf(queued));
	const byTitle = new Map(songs.map((song) => [song.title, song]));
	const mixed = (await shownTitles(page, songs)).map((title) => byTitle.get(title)!);
	expect(mixed[0]).toEqual(queued[0]);
	expect(new Set(mixed)).toEqual(new Set(queued));

	await finishSong(page);
	await expectQueue(page, [...mixed.slice(1), mixed[0]!]);
	await control(page, 'Next').click();
	const turned = [...mixed.slice(2), ...mixed.slice(0, 2)];
	await expectQueue(page, turned);

	await addFromSongs(page, soon, 'Play next');
	await addFromSongs(page, later, 'Add to queue');
	const extended = [turned[0]!, soon, ...turned.slice(1), later];
	await expectQueue(page, extended);
	await expectServerQueue(page, extended);

	await queuePanelOf(page).getByRole('button', { name: 'Clear' }).click();
	await expect(queuePanelOf(page).getByText('Your queue is empty')).toBeVisible();
	await page.getByRole('button', { name: 'Undo' }).last().click();
	await expectQueue(page, extended);
	await expectServerQueue(page, extended);

	await page.reload();
	await control(page, 'Queue').click();
	await expectQueue(page, extended);
	await control(page, 'Shuffle').click();
	await expect(control(page, 'Shuffle')).toHaveAttribute('aria-pressed', 'false');
	const place = queued.indexOf(turned[0]!);
	await expectQueue(page, [...queued.slice(place), ...queued.slice(0, place), soon, later]);
});

test('repeat keeps one song playing until the listener moves on', async ({ page }) => {
	const songs = await uploadSongs(page, ['Reed', 'Sage']);
	const [reed, sage] = songs as [Track, Track];
	await queueOnServer(page, songs);
	await openQueue(page);
	await startPlaying(page);
	const repeat = control(page, 'Repeat one');
	await expect(repeat).toHaveAttribute('aria-pressed', 'false');
	await repeat.click();
	await expect(repeat).toHaveAttribute('aria-pressed', 'true');
	await finishSong(page);
	await expect.poll(() => secondsPlayed(page)).toBeLessThan(5);
	await expectPlaying(page);
	await expectQueue(page, [reed, sage]);
	await control(page, 'Next').click();
	await expectQueue(page, [sage, reed]);
	await repeat.click();
	await expect(repeat).toHaveAttribute('aria-pressed', 'false');
	await finishSong(page);
	await expectQueue(page, [reed, sage]);
});

for (const { repeatMode, pressed } of [
	{ repeatMode: 'all', pressed: 'false' },
	{ repeatMode: 'one', pressed: 'true' }
] as const) {
	test(`a queue saved earlier with repeat ${repeatMode} opens with its current song on top`, async ({ page }) => {
		const songs = await uploadSongs(page, ['Tern', 'Umber', 'Vale']);
		const [tern, umber, vale] = songs as [Track, Track, Track];
		await leaveUnversionedState(page, songs, 1, repeatMode);
		await page.route((url) => url.pathname === '/api/queue', (route) => route.abort());
		await openQueue(page);
		await expectQueue(page, [umber, vale, tern]);
		await expect(control(page, 'Repeat one')).toHaveAttribute('aria-pressed', pressed);
	});
}

test('a lone song stops at its end, and next starts it over', async ({ page }) => {
	const songs = await uploadSongs(page, ['Willow']);
	await queueOnServer(page, songs);
	await openQueue(page);
	await startPlaying(page);
	await finishSong(page);
	await expect(control(page, 'Play')).toBeVisible();
	await expect(audioOf(page)).toHaveJSProperty('paused', true);
	await expect.poll(() => secondsPlayed(page)).toBe(0);
	await expectQueue(page, songs);

	await startPlaying(page);
	await seekTo(page, 15);
	await control(page, 'Next').click();
	await expect.poll(() => secondsPlayed(page)).toBeLessThan(10);
	await expectPlaying(page);
	await control(page, 'Pause').click();
	await expect(audioOf(page)).toHaveJSProperty('paused', true);

	await control(page, 'Repeat one').click();
	await startPlaying(page);
	await finishSong(page);
	await expect.poll(() => secondsPlayed(page)).toBeLessThan(10);
	await expectPlaying(page);
});

test('songs that cannot load are tried once around, then playback rests', async ({ page }) => {
	const songs = await uploadSongs(page, ['Xenon', 'Yarrow', 'Zinc']);
	await queueOnServer(page, songs);
	const isStream = (url: URL) => /\/stream$/.test(url.pathname);
	const tried: string[] = [];
	await page.route(isStream, (route) => {
		tried.push(new URL(route.request().url()).pathname.split('/')[3]!);
		return route.fulfill({ status: 500, body: '' });
	});
	await openQueue(page);
	await expect.poll(() => new Set(tried).size).toBe(3);
	await expect(control(page, 'Play')).toBeVisible();
	const attempts = tried.length;
	await page.waitForTimeout(1_500);
	expect(tried).toHaveLength(attempts);
	await expect(control(page, 'Play')).toBeVisible();

	await page.unroute(isStream);
	await startPlaying(page);
	await expect.poll(() => secondsPlayed(page)).toBeGreaterThan(0);
});

test('editing the queue never lifts a song above the playing one', async ({ page }) => {
	const songs = await uploadSongs(page, ['Fern', 'Gale', 'Hazel', 'Iris']);
	const [fern, gale, hazel, iris] = songs as [Track, Track, Track, Track];
	await queueOnServer(page, songs);
	await openQueue(page);
	await startPlaying(page);
	const handleOf = (song: Track) => queueRowOf(page, song).getByRole('button', { name: `Move ${song.title}` });
	const remove = (song: Track) => queueRowOf(page, song).getByRole('button', { name: 'Remove from queue' }).click();
	const undo = () => page.getByRole('button', { name: 'Undo' }).last().click();

	await expect(handleOf(fern)).toHaveCount(0);
	await handleOf(hazel).press('ArrowUp');
	await expectQueue(page, [fern, hazel, gale, iris]);
	await handleOf(hazel).press('ArrowUp');
	await expectQueue(page, [fern, hazel, gale, iris]);

	await queueRowOf(page, iris).hover();
	const from = (await handleOf(iris).boundingBox())!;
	const top = (await queueRowOf(page, fern).boundingBox())!;
	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(from.x + from.width / 2, top.y, { steps: 8 });
	await page.mouse.up();
	await expectQueue(page, [fern, iris, hazel, gale]);

	await queueRowOf(page, hazel).hover();
	await remove(hazel);
	await expectQueue(page, [fern, iris, gale]);
	await undo();
	await expectQueue(page, [fern, iris, hazel, gale]);

	await queueRowOf(page, fern).hover();
	await remove(fern);
	await expectQueue(page, [iris, hazel, gale]);
	await expectPlaying(page);
	await undo();
	await expectQueue(page, [iris, hazel, gale, fern]);
	await expectPlaying(page);
	await expectServerQueue(page, [iris, hazel, gale, fern]);
});

test('a queue longer than the server keeps stays whole on this device', async ({ page }) => {
	const [first, second] = (await uploadSongs(page, ['Long', 'Longer'])) as [Track, Track];
	await leaveUnversionedState(page, Array.from({ length: 205 }, (_, index) => (index % 2 === 0 ? first : second)), 0, 'off');
	await page.route((url) => url.pathname === '/api/queue', (route) => route.abort());
	await openQueue(page);
	await control(page, 'Next').click();
	await page.unrouteAll();
	await control(page, 'Next').click();
	await expect
		.poll(async () => ((await (await page.request.get(apiUrl('/api/queue'))).json()) as { items: unknown[] }).items.length)
		.toBe(200);
	const answered = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/queue');
	await page.reload();
	await answered;
	await control(page, 'Queue').click();
	await expect(queuePanelOf(page).getByRole('listitem').first()).toHaveAttribute('aria-setsize', '205');
});
