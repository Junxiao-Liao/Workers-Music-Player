import { expect, test } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, uploadTracks } from './helpers/api';
import { createAccount, createLibrary, signIn } from './helpers/libraries';

test('playlists can be created, filled, reordered, edited, emptied, and deleted', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	const api = await createApiSession('admin');
	const tracks = await uploadTracks(api, [
		{ title: `Playlist Alpha ${stamp}`, artist: `Playlist Artist ${stamp}`, seconds: 12 },
		{ title: `Playlist Beta ${stamp}`, artist: `Playlist Artist ${stamp}`, seconds: 12 },
		{ title: `Playlist Gamma ${stamp}`, artist: `Playlist Artist ${stamp}`, seconds: 12 }
	]);
	await api.dispose();
	const originalName = `E2E Playlist ${stamp}`;
	const renamed = `E2E Playlist Renamed ${stamp}`;

	await page.goto('/playlists');
	await page.getByRole('button', { name: 'Create playlist' }).first().click();
	const createDialog = page.getByRole('dialog');
	await createDialog.getByLabel('Name').fill(originalName);
	await createDialog.getByLabel('Description (optional)').fill('Behavioral coverage playlist');
	await createDialog.getByRole('button', { name: 'Create' }).click();
	await expect(page.getByText(originalName)).toBeVisible();
	await page.getByText(originalName).click();
	await expect(page.getByRole('heading', { name: originalName })).toBeVisible();
	await expect(page.getByRole('row')).toHaveCount(0);

	await page.getByRole('button', { name: 'Add songs' }).click();
	const addDialog = page.getByRole('dialog', { name: 'Add songs' });
	for (const track of tracks) {
		await addDialog.getByLabel('Search songs').fill(track.title);
		await addDialog.getByRole('checkbox', { name: track.title }).click();
	}
	await addDialog.getByRole('button', { name: 'Add 3 songs' }).click();
	await expect(addDialog).toBeHidden();
	await expect(page.getByText('3 songs', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Add songs' }).click();
	await addDialog.getByLabel('Search songs').fill(tracks[0]!.title);
	await expect(addDialog.getByRole('checkbox', { name: tracks[0]!.title })).toBeDisabled();
	await page.keyboard.press('Escape');
	await expect(addDialog).toBeHidden();

	const titles = tracks.map(({ title }) => title);
	const [alpha, beta, gamma] = titles as [string, string, string];
	const rowOf = (title: string) => page.getByRole('row').filter({ hasText: title });
	const handleOf = (title: string) => page.getByRole('button', { name: `Move ${title}` });
	const shownOrder = async () => (await page.getByRole('row').allInnerTexts()).flatMap((text) => titles.filter((title) => text.includes(title)));
	const playlistPath = `/api/playlists/${page.url().split('/').pop()}`;
	const isPlaylist = (url: URL) => url.pathname === playlistPath;
	const refreshes = Promise.withResolvers<void>();
	await page.route(isPlaylist, async (route) => {
		if (route.request().method() === 'GET') await refreshes.promise;
		await route.continue();
	});
	const savedOrder = async () => {
		const response = await page.request.get(apiUrl(`${playlistPath}/tracks`));
		const body = (await response.json()) as { items: { track: { title: string } }[] };
		return body.items.map((item) => item.track.title);
	};
	const from = (await handleOf(gamma).boundingBox())!;
	const to = (await handleOf(alpha).boundingBox())!;
	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
	await page.mouse.up();
	await expect.poll(shownOrder).toEqual([gamma, alpha, beta]);
	await expect.poll(savedOrder).toEqual([gamma, alpha, beta]);
	await handleOf(gamma).press('ArrowDown');
	await handleOf(gamma).press('ArrowDown');
	await expect.poll(savedOrder).toEqual([alpha, beta, gamma]);
	await expect.poll(shownOrder).toEqual([alpha, beta, gamma]);

	const options = page.getByRole('button', { name: 'Playlist options' });
	await options.click();
	await page.getByRole('menuitem', { name: 'Edit playlist' }).click();
	const editDialog = page.getByRole('dialog');
	await editDialog.getByLabel('Name').fill(renamed);
	const refreshed = page.waitForResponse((response) => isPlaylist(new URL(response.url())) && response.request().method() === 'GET');
	refreshes.resolve();
	await refreshed;
	await editDialog.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('heading', { name: renamed })).toBeVisible();

	await rowOf(beta).getByRole('button', { name: 'More actions' }).click();
	await page.getByRole('menuitem', { name: 'Remove from playlist' }).click();
	await expect(rowOf(beta)).toHaveCount(0);
	await expect.poll(savedOrder).toEqual([alpha, gamma]);
	await page.getByRole('button', { name: 'Undo' }).click();
	await expect.poll(savedOrder).toEqual([alpha, beta, gamma]);
	await expect.poll(shownOrder).toEqual([alpha, beta, gamma]);

	await options.click();
	await page.getByRole('menuitem', { name: 'Delete playlist' }).click();
	const deleteDialog = page.getByRole('alertdialog');
	await deleteDialog.getByRole('button', { name: 'Delete', exact: true }).click();
	await expect(page).toHaveURL(/\/playlists$/);
	await expect(page.getByText(renamed)).toBeHidden();
});

test('home, artists, and global search expose the same library graph', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	const artist = `Discovery Artist ${stamp}`;
	const api = await createApiSession('admin');
	const [track] = await uploadTracks(api, [{
		title: `Discovery Track ${stamp}`,
		artist,
		album: `Discovery Album ${stamp}`,
		seconds: 30
	}]);
	const playlistName = `Discovery Playlist ${stamp}`;
	const playlistResponse = await api.post(apiUrl('/api/playlists'), {
		data: { name: playlistName, description: 'Discovery coverage' }
	});
	expect(playlistResponse.status(), await playlistResponse.text()).toBe(201);
	const playlist = await playlistResponse.json();
	const addResponse = await api.post(apiUrl(`/api/playlists/${playlist.id}/tracks`), {
		data: { trackId: track!.id }
	});
	expect(addResponse.status(), await addResponse.text()).toBe(201);
	const telemetry = await page.request.post(apiUrl('/api/playback-events'), {
		data: {
			events: [{
				trackId: track!.id,
				playlistId: playlist.id,
				startedAt: new Date().toISOString(),
				positionMs: 12_000,
				event: 'progress'
			}]
		}
	});
	expect(telemetry.status(), await telemetry.text()).toBe(204);

	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Continue listening' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Recently added' })).toBeVisible();
	await expect(page.getByText(track!.title).first()).toBeVisible();
	await expect(page.getByText(playlistName).first()).toBeVisible();

	await page.goto('/artists');
	await page.getByLabel('Search artists').fill(artist);
	await page.getByRole('link', { name: artist }).click();
	await expect(page.getByRole('heading', { name: artist })).toBeVisible();
	await expect(page.getByRole('button', { name: track!.title })).toBeVisible();
	await expect(page.getByText('1 song')).toBeVisible();

	await page.goto('/search');
	await page.getByPlaceholder('Search songs, artists and playlists').fill('Discovery');
	await expect(page.getByRole('heading', { name: 'Songs' })).toBeVisible();
	await expect(page.getByText(track!.title).first()).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Artists' })).toBeVisible();
	await expect(page.getByText(artist).first()).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Playlists', level: 1 })).toBeVisible();
	await expect(page.getByText(playlistName).first()).toBeVisible();
	await api.dispose();
});

test('a song, playlist or artist that is gone says so and leads to the others', async ({ page }) => {
	await authenticatePage(page, 'member');
	const attempts: string[] = [];
	page.on('request', (request) => {
		if (/\/api\/[a-z]+\/[a-z]+_gone$/.test(request.url())) attempts.push(request.url());
	});
	for (const [path, message, link] of [
		['/library/trk_gone', 'Song not found', 'Songs'],
		['/playlists/pls_gone', 'Playlist not found', 'Playlists'],
		['/artists/art_gone', 'Artist not found', 'Artists']
	] as const) {
		await page.goto(path);
		await expect(page.getByRole('heading', { name: message, exact: true })).toBeVisible();
		expect(attempts.splice(0)).toHaveLength(1);
		await expect(page.getByRole('button', { name: 'Retry' })).toHaveCount(0);
		await page.getByRole('main').getByRole('link', { name: link }).click();
		await expect(page.getByRole('heading', { name: link === 'Artists' ? 'Songs' : link })).toBeAttached();
	}
});

test('an empty library offers one way to add music and an empty playlist nothing to play', async ({ page, context }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'empty');
	await createLibrary(admin, owner);
	await admin.dispose();
	const { api, token } = await signIn(owner);
	await context.addCookies([{ name: 'session', value: token, url: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' }]);
	for (const path of ['/library', '/artists']) {
		await page.goto(path);
		await expect(page.getByRole('heading', { name: 'No songs yet', exact: true })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Add music' })).toHaveCount(1);
		await expect(page.getByRole('searchbox')).toHaveCount(0);
	}
	const { id } = (await (await api.post(apiUrl('/api/playlists'), { data: { name: 'Nothing yet' } })).json()) as { id: string };
	await page.goto(`/playlists/${id}`);
	await expect(page.getByRole('heading', { name: 'Nothing yet' })).toBeVisible();
	await expect(page.getByRole('main').getByRole('button', { name: 'Add songs' })).toHaveCount(1);
	await expect(page.getByRole('main').getByRole('button', { name: /^(Play|Shuffle)$/ })).toHaveCount(0);
	await api.dispose();
});

test('a playlist shows the covers of its first four albums without asking for its songs', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	const albums = ['One', 'Two', 'Three', 'Four', 'Five'].map((name) => `Mosaic ${name} ${stamp}`);
	const songs = await uploadTracks(page.request, albums.map((album) => ({ title: `Song of ${album}`, album, seconds: 2 })));
	const openers = await uploadTracks(
		page.request,
		Array.from({ length: 9 }, (_, index) => ({ title: `Opener ${index} ${stamp}`, album: albums[0]!, seconds: 2 }))
	);
	const name = `Mosaic ${stamp}`;
	const { id } = await (await page.request.post(apiUrl('/api/playlists'), { data: { name } })).json();
	await page.request.post(apiUrl(`/api/playlists/${id}/songs`), { data: { trackIds: [...openers, ...songs].map((song) => song.id) } });
	const songRequests: string[] = [];
	page.on('request', (request) => {
		if (/\/playlists\/[^/]+\/tracks/.test(request.url())) songRequests.push(request.url());
	});
	await page.goto('/playlists');
	const covers = page.getByRole('link', { name }).locator('[data-sleeve]');
	const coverNames = () => covers.evaluateAll((sleeves) => [...new Set(sleeves.map((sleeve) => sleeve.getAttribute('data-sleeve')))]);
	await expect.poll(coverNames).toEqual(albums.slice(0, 4));
	expect(songRequests).toEqual([]);

	await page.getByRole('link', { name }).click();
	const headerCovers = page.locator('main [data-sleeve]:not([role="row"] *)');
	await expect(page.getByRole('row').first()).toBeVisible();
	await expect
		.poll(() => headerCovers.evaluateAll((sleeves) => [...new Set(sleeves.map((sleeve) => sleeve.getAttribute('data-sleeve')))]))
		.toEqual(albums.slice(0, 4));
});
