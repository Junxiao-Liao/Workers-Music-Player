import { expect, test, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, defaultTenantId, secondaryTenantId, uploadTrack, uploadTracks, type Track } from './helpers/api';
import { createAccount, createLibrary, listLibraries, signIn } from './helpers/libraries';
import { audioOf, expectPlaying, titlesOf } from './helpers/queue';

const origin = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173';

const openSession = (page: Page, token: string) => page.context().addCookies([{ name: 'session', value: token, url: origin }]);

const songTable = (page: Page) => page.getByRole('table', { name: 'Songs' });
const songRow = (page: Page, title: string) => songTable(page).getByRole('row').filter({ hasText: title });
const headerOf = (page: Page, name: string) => songTable(page).getByRole('columnheader', { name, exact: true });
const libraryList = (page: Page) => page.getByRole('main').getByRole('list', { name: 'Libraries' });
const action = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name, exact: true });

const shownTitles = async (page: Page, songs: readonly Track[]) =>
	(await songTable(page).getByRole('row').allInnerTexts()).flatMap((text) => titlesOf(songs).filter((title) => text.includes(title)));

const queuedTitles = async (page: Page) => {
	const { items } = (await (await page.request.get(apiUrl('/api/queue'))).json()) as { items: { track: { title: string } }[] };
	return items.map(({ track }) => track.title);
};

async function openSongMenu(page: Page, title: string) {
	await songRow(page, title).getByRole('button', { name: 'More actions' }).click();
	await expect(page.getByRole('menuitem', { name: 'Details' })).toBeVisible();
}

async function addToLibrary(page: Page, title: string, libraryName: string) {
	await openSongMenu(page, title);
	await page.getByRole('menuitem', { name: 'Add to library' }).click();
	await page.getByRole('dialog', { name: 'Add to library' }).getByRole('button', { name: libraryName }).click();
}

async function ownerOfTwo(label: string) {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, label);
	const first = await createLibrary(admin, owner);
	const second = await createLibrary(admin, owner);
	await admin.dispose();
	return { owner, first, second, ...(await signIn(owner)) };
}

test('a library is found, opened, searched and played like a playlist', async ({ page }) => {
	const { api, token, first, second } = await ownerOfTwo('browser');
	const stamp = Date.now();
	const songs = await uploadTracks(api, ['Alpha', 'Beta', 'Gamma'].map((name, index) => ({ title: `${name} ${stamp}`, seconds: 30 + index })), first.id);
	const other = await uploadTrack(api, { title: `Delta ${stamp}`, seconds: 40 }, second.id);
	await openSession(page, token);

	await page.goto('/libraries');
	await expect(page.getByRole('heading', { name: 'Libraries', level: 1 })).toBeVisible();
	await expect(libraryList(page).getByRole('link')).toHaveCount(2);
	const card = libraryList(page).getByRole('link', { name: first.name });
	await expect(card).toContainText('3 songs');
	await expect(card).toContainText('1:33');
	await expect(libraryList(page).getByRole('link', { name: second.name })).toContainText('1 song');

	const search = page.getByRole('searchbox', { name: 'Search libraries' });
	await search.fill(second.name);
	await expect(libraryList(page).getByRole('link')).toHaveCount(1);
	await search.fill(`nothing-${stamp}`);
	await expect(page.getByText('No matches')).toBeVisible();
	await page.getByRole('main').getByRole('button', { name: 'Clear' }).last().click();
	await expect(libraryList(page).getByRole('link')).toHaveCount(2);

	await card.click();
	await expect(page).toHaveURL(new RegExp(`/libraries/${first.id}$`));
	await expect(page.getByRole('heading', { name: first.name, level: 1 })).toBeVisible();
	await expect(page.getByText('3 songs', { exact: true })).toBeVisible();
	await expect(songTable(page).getByRole('row')).toHaveCount(4);
	await expect(songRow(page, other.title)).toHaveCount(0);
	await expect(headerOf(page, 'Library')).toHaveCount(0);
	for (const name of ['Add music', 'Share']) await expect(action(page, name)).toBeVisible();

	await headerOf(page, 'Title').getByRole('button').click();
	await expect.poll(() => shownTitles(page, songs)).toEqual(titlesOf(songs));
	await action(page, 'Play').click();
	await expectPlaying(page);
	await expect(audioOf(page)).toHaveAttribute('data-track-id', songs[0]!.id);
	await expect.poll(() => queuedTitles(page)).toEqual(titlesOf(songs));

	await action(page, 'Shuffle').click();
	await expectPlaying(page);
	await expect.poll(async () => (await queuedTitles(page)).sort()).toEqual(titlesOf(songs));

	await page.getByRole('searchbox', { name: 'Search songs' }).fill(songs[1]!.title);
	await expect.poll(() => shownTitles(page, songs)).toEqual([songs[1]!.title]);
	await page.getByRole('main').getByRole('button', { name: 'Libraries', exact: true }).click();
	await expect(page).toHaveURL(/\/libraries$/);
	await api.dispose();
});

test('every column of the song table sorts both ways across libraries', async ({ page }) => {
	const { api, token, first, second } = await ownerOfTwo('sorter');
	const stamp = Date.now();
	const upload = (title: string, artist: string, album: string, seconds: number, libraryId: string) =>
		uploadTrack(api, { title: `${title} ${stamp}`, artist, album, seconds }, libraryId);
	const songs = [
		await upload('Birch', 'Dora', 'Cellar', 4, first.id),
		await upload('Aspen', 'Cleo', 'Dome', 2, second.id),
		await upload('Cedar', 'Anna', 'Barn', 3, first.id),
		await upload('Dogwood', 'Bert', 'Attic', 1, second.id)
	];
	const [birch, aspen, cedar, dogwood] = songs as [Track, Track, Track, Track];
	await page.setViewportSize({ width: 1440, height: 900 });
	await openSession(page, token);

	const orders = [
		{ column: 'Title', field: 'title', ascending: [aspen, birch, cedar, dogwood], starts: 'asc' },
		{ column: 'Artist', field: 'artist', ascending: [cedar, dogwood, aspen, birch], starts: 'asc' },
		{ column: 'Album', field: 'album', ascending: [dogwood, cedar, birch, aspen], starts: 'asc' },
		{ column: 'Time', field: 'durationMs', ascending: [dogwood, aspen, cedar, birch], starts: 'asc' },
		{ column: 'Added', field: 'createdAt', ascending: [birch, aspen, cedar, dogwood], starts: 'desc' }
	] as const;
	const checkColumn = async ({ column, field, ascending, starts }: (typeof orders)[number]) => {
		for (const direction of starts === 'asc' ? (['asc', 'desc'] as const) : (['desc', 'asc'] as const)) {
			await headerOf(page, column).getByRole('button').click();
			await expect(headerOf(page, column)).toHaveAttribute('aria-sort', direction === 'asc' ? 'ascending' : 'descending');
			await expect(songTable(page).locator('[aria-sort]')).toHaveCount(1);
			await expect.poll(() => new URL(page.url()).searchParams.get('sort')).toBe(`${field}:${direction}`);
			await expect.poll(() => shownTitles(page, songs)).toEqual(titlesOf(direction === 'asc' ? ascending : [...ascending].reverse()));
		}
	};

	await page.goto('/library');
	await expect(headerOf(page, 'Added')).toHaveAttribute('aria-sort', 'descending');
	await expect(songTable(page).getByRole('columnheader')).toHaveText(['Title', 'Artist', 'Album', 'Library', 'Added', 'Time', '']);
	await expect(headerOf(page, 'More actions').getByRole('button')).toHaveCount(0);
	for (const order of orders) await checkColumn(order);

	const libraryNames = () => songTable(page).getByRole('link', { name: /^library-/ }).allInnerTexts();
	const byName = [first.name, second.name].sort();
	await headerOf(page, 'Library').getByRole('button').click();
	await expect.poll(libraryNames).toEqual([byName[0], byName[0], byName[1], byName[1]]);
	await headerOf(page, 'Library').getByRole('button').click();
	await expect.poll(libraryNames).toEqual([byName[1], byName[1], byName[0], byName[0]]);
	await page.reload();
	await expect(headerOf(page, 'Library')).toHaveAttribute('aria-sort', 'descending');
	await expect.poll(libraryNames).toEqual([byName[1], byName[1], byName[0], byName[0]]);
	await songRow(page, birch.title).getByRole('link', { name: first.name }).click();
	await expect(page).toHaveURL(new RegExp(`/libraries/${first.id}$`));
	await headerOf(page, 'Artist').getByRole('button').click();
	await expect.poll(() => shownTitles(page, songs)).toEqual(titlesOf([cedar, birch]));

	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/library');
	const sortBy = async (name: string) => {
		await page.getByRole('button', { name: 'Sort', exact: true }).click();
		await page.getByRole('menuitem', { name, exact: true }).or(page.getByRole('menuitemradio', { name, exact: true })).click();
	};
	await expect(songTable(page).getByRole('columnheader')).toHaveCount(0);
	await sortBy('Title');
	await expect.poll(() => shownTitles(page, songs)).toEqual(titlesOf([aspen, birch, cedar, dogwood]));
	await sortBy('Title');
	await expect.poll(() => shownTitles(page, songs)).toEqual(titlesOf([dogwood, cedar, birch, aspen]));
	await api.dispose();
});

test('a song is added to another library once and lives there on its own', async ({ page }) => {
	const { api, token, first, second } = await ownerOfTwo('copier');
	const { title } = await uploadTrack(api, { title: `Copied ${Date.now()}`, artist: 'Copied Artist', seconds: 3 }, first.id);
	await openSession(page, token);
	await page.goto(`/libraries/${first.id}`);
	await openSongMenu(page, title);
	await page.getByRole('menuitem', { name: 'Add to library' }).click();
	const dialog = page.getByRole('dialog', { name: 'Add to library' });
	await expect(dialog.getByRole('button', { name: second.name })).toBeVisible();
	await expect(dialog.getByRole('button', { name: first.name })).toHaveCount(0);
	await dialog.getByRole('button', { name: second.name }).click();
	await expect(page.getByText(`Added to ${second.name}.`)).toBeVisible();
	await expect(dialog).toBeHidden();
	await addToLibrary(page, title, second.name);
	await expect(page.getByText(`Already in ${second.name}.`)).toBeVisible();

	await page.goto('/library');
	await expect(songRow(page, title)).toHaveCount(2);
	await songRow(page, title).filter({ hasText: second.name }).getByRole('button', { name: 'More actions' }).click();
	await page.getByRole('menuitem', { name: 'Delete' }).click();
	await expect(songRow(page, title)).toHaveCount(1);
	await expect(songRow(page, title)).toContainText(first.name);
	await page.goto(`/libraries/${second.id}`);
	await expect(page.getByRole('heading', { name: 'No songs yet' })).toBeVisible();
	await api.dispose();
});

test('a listener can add a shared song to their own library but not change the original', async ({ page }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'lender');
	const listener = await createAccount(admin, 'listener');
	const shared = await createLibrary(admin, owner, [{ userId: listener.id, role: 'viewer' }]);
	const own = await createLibrary(admin, listener);
	await admin.dispose();
	const lender = await signIn(owner);
	const song = await uploadTrack(lender.api, { title: `Lent ${Date.now()}`, seconds: 3 }, shared.id);
	await lender.api.dispose();
	const { api, token } = await signIn(listener);
	await openSession(page, token);

	await page.goto(`/libraries/${shared.id}`);
	await expect(action(page, 'Play')).toBeEnabled();
	for (const name of ['Add music', 'Share']) await expect(action(page, name)).toHaveCount(0);
	await openSongMenu(page, song.title);
	await expect(page.getByRole('menuitem', { name: 'Delete' })).toHaveCount(0);
	await page.keyboard.press('Escape');
	await page.goto(`/library/${song.id}`);
	await expect(page.getByRole('heading', { name: song.title })).toBeVisible();
	await expect(action(page, 'Edit')).toHaveCount(0);
	await action(page, 'More actions').click();
	await expect(page.getByRole('menuitem')).toHaveText(['Add to library']);
	await page.getByRole('menuitem', { name: 'Add to library' }).click();
	await page.getByRole('dialog', { name: 'Add to library' }).getByRole('button', { name: own.name }).click();
	await expect(page.getByText(`Added to ${own.name}.`)).toBeVisible();

	await page.goto(`/libraries/${own.id}`);
	await openSongMenu(page, song.title);
	await expect(page.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
	await expect(page.getByRole('menuitem', { name: 'Add to library' })).toHaveCount(0);
	await page.getByRole('menuitem', { name: 'Details' }).click();
	await expect(action(page, 'Edit')).toBeVisible();
	await api.dispose();
});

test('home, artists and search bring the songs of every library together', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	const artist = `Discovery Artist ${stamp}`;
	const api = await createApiSession('admin');
	const track = await uploadTrack(api, { title: `Discovery Track ${stamp}`, artist, album: `Discovery Album ${stamp}`, seconds: 30 }, defaultTenantId);
	const elsewhere = await uploadTrack(api, { title: `Discovery Elsewhere ${stamp}`, artist, album: `Discovery Other ${stamp}`, seconds: 40 }, secondaryTenantId);
	await api.dispose();
	const telemetry = await page.request.post(apiUrl('/api/playback-events'), {
		data: { events: [{ trackId: elsewhere.id, startedAt: new Date().toISOString(), positionMs: 12_000, event: 'progress' }] }
	});
	expect(telemetry.status(), await telemetry.text()).toBe(204);

	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Continue listening' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Recently added' })).toBeVisible();
	for (const { title } of [track, elsewhere]) await expect(page.getByText(title).first()).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Libraries' })).toBeVisible();
	for (const name of ['Default', 'Secondary']) await expect(libraryList(page).getByRole('link', { name })).toBeVisible();

	await page.goto('/artists');
	await page.getByLabel('Search artists').fill(artist);
	await expect(page.getByRole('link', { name: artist })).toHaveCount(1);
	await page.getByRole('link', { name: artist }).click();
	await expect(page.getByRole('heading', { name: artist })).toBeVisible();
	await expect(page.getByText('2 songs', { exact: true })).toBeVisible();
	await expect(songRow(page, track.title)).toContainText('Default');
	await expect(songRow(page, elsewhere.title)).toContainText('Secondary');
	for (const { artists } of [track, elsewhere]) {
		await page.goto(`/artists/${artists[0]!.id}`);
		await expect(page.getByText('2 songs', { exact: true })).toBeVisible();
	}

	await page.goto('/search');
	const search = page.getByPlaceholder('Search songs, artists and libraries');
	await search.fill(String(stamp));
	await expect(page.getByRole('heading', { name: 'Songs' })).toBeVisible();
	for (const { title } of [track, elsewhere]) await expect(songRow(page, title)).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Artists' })).toBeVisible();
	await expect(page.getByRole('list', { name: 'Artists' }).getByRole('link', { name: artist })).toHaveCount(1);
	await search.fill('Secondary');
	await expect(page.getByRole('heading', { name: 'Libraries' })).toBeVisible();
	await libraryList(page).getByRole('link', { name: 'Secondary' }).click();
	await expect(page.getByRole('heading', { name: 'Secondary', level: 1 })).toBeVisible();
});

test('an admin listens to and edits libraries they were never added to', async ({ page }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'private');
	const library = await createLibrary(admin, owner);
	await admin.dispose();
	const { api } = await signIn(owner);
	const song = await uploadTrack(api, { title: `Private ${Date.now()}`, seconds: 3 }, library.id);
	expect((await listLibraries(api)).map(({ id }) => id)).toEqual([library.id]);
	await api.dispose();

	await authenticatePage(page, 'admin');
	await expect(page.getByText(song.title).first()).toBeVisible();
	await page.goto('/libraries');
	await page.getByRole('searchbox', { name: 'Search libraries' }).fill(library.name);
	await libraryList(page).getByRole('link', { name: library.name }).click();
	await expect(songRow(page, song.title)).toBeVisible();
	for (const name of ['Play', 'Add music', 'Share']) await expect(action(page, name)).toBeVisible();
	await page.goto('/library');
	await page.getByRole('searchbox', { name: 'Search songs' }).fill(song.title);
	await expect(songRow(page, song.title)).toContainText(library.name);
	await page.goto('/search');
	await page.getByPlaceholder('Search songs, artists and libraries').fill(library.name);
	await expect(libraryList(page).getByRole('link', { name: library.name })).toBeVisible();
	await page.goto(`/library/${song.id}`);
	await expect(action(page, 'Edit')).toBeVisible();

	await authenticatePage(page, 'member');
	await page.goto(`/libraries/${library.id}`);
	await expect(page.getByRole('heading', { name: 'Library not found' })).toBeVisible();
	await page.goto(`/library/${song.id}`);
	await expect(page.getByRole('heading', { name: 'Song not found' })).toBeVisible();
});

test('a song, library or artist that is gone says so and leads to the others', async ({ page }) => {
	await authenticatePage(page, 'member');
	const attempts: string[] = [];
	page.on('request', (request) => {
		if (/\/api\/[a-z]+\/[a-z]+_gone$/.test(request.url())) attempts.push(request.url());
	});
	for (const [path, message, link] of [
		['/library/trk_gone', 'Song not found', 'Songs'],
		['/libraries/tnt_gone', 'Library not found', 'Libraries'],
		['/artists/art_gone', 'Artist not found', 'Artists']
	] as const) {
		await page.goto(path);
		await expect(page.getByRole('heading', { name: message, exact: true })).toBeVisible();
		expect(attempts.splice(0)).toHaveLength(1);
		await expect(page.getByRole('button', { name: 'Retry' })).toHaveCount(0);
		await page.getByRole('main').getByRole('link', { name: link }).click();
		await expect(page.getByRole('heading', { name: link === 'Artists' ? 'Songs' : link })).toBeAttached();
	}
	for (const path of ['/playlists', '/playlists/pls_gone']) {
		await page.goto(path);
		await expect(page.getByText('Page not found')).toBeVisible();
	}
});

test('an empty library offers one way to add music and nothing to play', async ({ page }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'empty');
	const library = await createLibrary(admin, owner);
	await admin.dispose();
	const { api, token } = await signIn(owner);
	await api.dispose();
	await openSession(page, token);
	for (const path of ['/', '/library', '/artists', `/libraries/${library.id}`]) {
		await page.goto(path);
		await expect(page.getByRole('heading', { name: 'No songs yet', exact: true })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Add music' })).toHaveCount(1);
		await expect(page.getByRole('searchbox')).toHaveCount(0);
		await expect(page.getByRole('main').getByRole('button', { name: /^(Play|Shuffle)$/ })).toHaveCount(0);
	}
	await expect(page.getByRole('heading', { name: library.name, level: 1 })).toBeVisible();
});

test('an artist shows the covers of their first four albums', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	const artist = `Mosaic Artist ${stamp}`;
	const albums = ['One', 'Two', 'Three', 'Four', 'Five'].map((name) => `Mosaic ${name} ${stamp}`);
	const songs = await uploadTracks(page.request, albums.map((album, index) => ({ title: `${index + 1} Song ${stamp}`, artist, album })), defaultTenantId);
	await page.goto(`/artists/${songs[0]!.artists[0]!.id}`);
	await expect(songRow(page, songs[0]!.title)).toBeVisible();
	await expect
		.poll(() =>
			page
				.locator('main [data-sleeve]:not([role="row"] *)')
				.evaluateAll((sleeves) => [...new Set(sleeves.map((sleeve) => sleeve.getAttribute('data-sleeve')))])
		)
		.toEqual(albums.slice(0, 4));
});
