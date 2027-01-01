import { expect, test, type Locator, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, uploadTrack } from './helpers/api';

async function waitForQueryResponse(page: Page, pathname: string, q: string) {
	const responsePromise = page.waitForResponse((response) => {
		const url = new URL(response.url());
		return response.ok() && url.pathname === pathname && url.searchParams.get('q') === q;
	});
	return responsePromise;
}

async function fillAndWait(page: Page, label: string, q: string, pathname: string) {
	const responsePromise = waitForQueryResponse(page, pathname, q);
	await page.getByLabel(label).fill(q);
	await responsePromise;
}

for (const colorScheme of ['dark', 'light'] as const) {
	test(`surfaces stay flat and the sung line is marked in ${colorScheme} mode`, async ({ page }) => {
		await page.emulateMedia({ colorScheme });
		await authenticatePage(page, 'admin');
		const track = await uploadTrack(page.request, {
			title: `Flat Surface ${Date.now()}`,
			artist: 'Flat Surface Artist',
			seconds: 60,
			lyricsLrc: '[00:00.00]First flat line\n[00:20.00]Second flat line'
		});

		for (const route of ['/', '/library', '/admin']) {
			await page.goto(route);
			const main = page.getByRole('main');
			await expect(main.getByRole('heading').first()).toBeAttached();
			expect(await main.evaluate((element) => getComputedStyle(element).backgroundImage)).toBe('none');
		}

		await page.goto(`/library/${track.id}`);
		await page.getByRole('main').getByRole('button', { name: 'Play', exact: true }).click();
		const playerBar = page.getByRole('region', { name: 'Player' });
		await expect(playerBar).toBeVisible();
		expect(await playerBar.evaluate((element) => getComputedStyle(element).backgroundImage)).toBe('none');
		await playerBar.getByRole('button', { name: 'Lyrics' }).click();
		const player = page.getByRole('dialog');
		const sungLine = player.getByRole('button', { name: 'First flat line' });
		const laterLine = player.getByRole('button', { name: 'Second flat line' });
		await expect(sungLine).toHaveAttribute('aria-current', 'true');
		await expect(laterLine).not.toHaveAttribute('aria-current', 'true');
		const inkOf = (line: Locator) => line.evaluate((element) => getComputedStyle(element).color);
		expect(await inkOf(sungLine)).not.toBe(await inkOf(laterLine));
		expect(await laterLine.evaluate((element) => getComputedStyle(element).filter)).toBe('none');
	});
}

test('viewer accounts see playback actions without library mutation controls', async ({ page }) => {
	const api = await createApiSession('admin');
	const stamp = Date.now();
	const track = await uploadTrack(api, {
		title: `Viewer Hidden ${stamp}`,
		artist: 'Viewer Hidden Artist',
		seconds: 2
	});
	const playlistResponse = await api.post(apiUrl('/api/playlists'), {
		data: { name: `Viewer Playlist ${stamp}` }
	});
	expect(playlistResponse.status(), await playlistResponse.text()).toBe(201);
	const playlist = await playlistResponse.json();
	const addResponse = await api.post(apiUrl(`/api/playlists/${playlist.id}/tracks`), {
		data: { trackId: track.id }
	});
	expect(addResponse.status(), await addResponse.text()).toBe(201);
	await api.dispose();

	await authenticatePage(page, 'viewer');
	for (const route of ['/', '/library', '/artists']) {
		await page.goto(route);
		await expect(page.getByRole('link', { name: /Viewer Hidden/ }).or(page.getByRole('button', { name: track.title })).first()).toBeVisible();
		await expect(page.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Add music' })).toHaveCount(0);
	}
	await page.getByRole('button', { name: 'Account' }).click();
	await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeVisible();
	await expect(page.getByRole('menuitem', { name: 'Admin' })).toHaveCount(0);
	await page.keyboard.press('Escape');
	await page.goto(`/library/${track.id}`);
	await expect(page.getByRole('heading', { name: track.title })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Add to queue' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Lyrics' })).toBeHidden();
	await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeHidden();
	await expect(page.getByRole('main').getByRole('button', { name: 'More actions' })).toBeHidden();

	await page.goto('/library');
	await fillAndWait(page, 'Search songs', track.title, '/api/tracks');
	await page.getByRole('row').filter({ hasText: track.title }).getByRole('button', { name: 'More actions' }).click();
	await expect(page.getByRole('menuitem', { name: 'Play next' })).toBeVisible();
	await expect(page.getByRole('menuitem', { name: 'Details' })).toBeVisible();
	await expect(page.getByRole('menuitem', { name: 'Add to playlist' })).toHaveCount(0);
	await expect(page.getByRole('menuitem', { name: 'Delete' })).toHaveCount(0);
	await page.keyboard.press('Escape');

	await page.goto('/playlists');
	await expect(page.getByRole('button', { name: 'Create playlist' })).toHaveCount(0);
	await page.goto(`/playlists/${playlist.id}`);
	await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Add songs' })).toBeHidden();
	await expect(page.getByRole('button', { name: 'Playlist options' })).toBeHidden();
	await expect(page.getByRole('button', { name: /^Move / })).toHaveCount(0);
	await page.getByRole('row').filter({ hasText: track.title }).getByRole('button', { name: 'More actions' }).click();
	await expect(page.getByRole('menuitem', { name: 'Details' })).toBeVisible();
	await expect(page.getByRole('menuitem', { name: 'Remove from playlist' })).toHaveCount(0);
});
