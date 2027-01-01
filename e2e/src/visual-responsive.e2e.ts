import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, uploadTracks } from './helpers/api';

const mobileViewport = { width: 390, height: 844 };

async function expectNoHorizontalOverflow(page: Page) {
	const metrics = await page.evaluate(() => ({
		innerWidth: window.innerWidth,
		documentScrollWidth: document.documentElement.scrollWidth,
		bodyScrollWidth: document.body.scrollWidth
	}));
	expect(Math.max(metrics.documentScrollWidth, metrics.bodyScrollWidth)).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

async function gotoAndExpectHeading(page: Page, route: string, heading: string) {
	let lastError: unknown;
	for (let attempt = 0; attempt < 2; attempt += 1) {
		await page.goto(route);
		try {
			await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible({ timeout: attempt === 0 ? 5_000 : 10_000 });
			return;
		} catch (error) {
			lastError = error;
		}
	}
	throw lastError;
}

function cssColorChannels(value: string) {
	const srgb = value.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
	if (srgb) return [Number(srgb[1]), Number(srgb[2]), Number(srgb[3])];
	const rgb = value.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)$/);
	return rgb ? [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255] : [1, 1, 1];
}

function linearColorChannel(value: number) {
	return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(channels: number[]) {
	const [red = 0, green = 0, blue = 0] = channels.map(linearColorChannel);
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(first: number[], second: number[]) {
	const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
	return ((values[0] ?? 0) + 0.05) / ((values[1] ?? 0) + 0.05);
}

async function expectDarkSurface(surface: Locator) {
	const colors = await surface.evaluate((element) => {
		const ancestry = (node: Element | null): Element[] => (node ? [node, ...ancestry(node.parentElement)] : []);
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = 1;
		const context = canvas.getContext('2d')!;
		const layers = ['rgb(255, 255, 255)', ...ancestry(element).map((node) => getComputedStyle(node).backgroundColor).reverse()];
		layers.forEach((layer) => {
			context.fillStyle = layer;
			context.fillRect(0, 0, 1, 1);
		});
		const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
		return { background: `rgb(${red}, ${green}, ${blue})`, ink: getComputedStyle(element).color };
	});
	const background = cssColorChannels(colors.background);
	expect(Math.max(...background), JSON.stringify(colors)).toBeLessThan(0.45);
	expect(contrastRatio(cssColorChannels(colors.ink), background), JSON.stringify(colors)).toBeGreaterThanOrEqual(4.5);
}

async function fillSearchAndWait(page: Page, label: string, q: string, pathname: string) {
	const responsePromise = page.waitForResponse((response) => {
		const url = new URL(response.url());
		return response.ok() && url.pathname === pathname && url.searchParams.get('q') === q;
	});
	await page.getByLabel(label).fill(q);
	await responsePromise;
}

async function captureAuditScreenshot(page: Page, name: string, fullPage = true) {
	const directory = process.env.VISUAL_AUDIT_DIR;
	if (!directory) return;
	mkdirSync(directory, { recursive: true });
	await page.screenshot({ path: path.join(directory, `${name}.png`), fullPage });
}

const sleeveOn = (owner: Locator) => owner.locator('[data-sleeve]').first();

test('songs without covers carry a sleeve named after their album, else the song', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	await uploadTracks(page.request, [
		{ title: `Roads Visual ${stamp}`, artist: `Portishead ${stamp}`, album: `“Dummy” ${stamp}`, seconds: 0.2 },
		{ title: `Glory Box Visual ${stamp}`, artist: `Portishead ${stamp}`, album: `“Dummy” ${stamp}`, seconds: 0.2 },
		{ title: `彼岸花 Visual ${stamp}`, artist: `王菲 ${stamp}`, album: `寓言 ${stamp}`, seconds: 0.2 },
		{ title: `nude Visual ${stamp}`, artist: `Radiohead ${stamp}`, album: null, seconds: 0.2 }
	]);
	await page.goto('/library');
	await fillSearchAndWait(page, 'Search songs', `Visual ${stamp}`, '/api/tracks');
	const songRow = (title: string) => page.getByRole('row').filter({ hasText: `${title} Visual ${stamp}` });
	await expect(sleeveOn(songRow('Roads'))).toHaveAttribute('data-sleeve', `“Dummy” ${stamp}`);
	await expect(sleeveOn(songRow('彼岸花'))).toHaveAttribute('data-sleeve', `寓言 ${stamp}`);
	await expect(sleeveOn(songRow('nude'))).toHaveAttribute('data-sleeve', `nude Visual ${stamp}`);
	const drawingOf = (title: string) => sleeveOn(songRow(title)).evaluate((element) => element.outerHTML);
	expect(await drawingOf('Roads')).toBe(await drawingOf('Glory Box'));
	const writingModes = await sleeveOn(songRow('彼岸花')).evaluate((element) => [...element.querySelectorAll('*')].map((part) => getComputedStyle(part).writingMode));
	expect(new Set(writingModes)).toEqual(new Set(['horizontal-tb']));

	await page.goto('/artists');
	await fillSearchAndWait(page, 'Search artists', String(stamp), '/api/artists');
	await expect(sleeveOn(page.getByRole('link', { name: `王菲 ${stamp}` }))).toHaveAttribute('data-sleeve', `寓言 ${stamp}`);
});

test('mobile routes stay inside the viewport and playback chrome remains usable', async ({ page }) => {
	await page.setViewportSize(mobileViewport);
	await page.emulateMedia({ colorScheme: 'dark' });
	await authenticatePage(page, 'admin');
	const navigation = page.getByRole('navigation', { name: 'Primary navigation' });
	await expectDarkSurface(page.getByRole('banner'));
	await expectDarkSurface(navigation);
	await page.request.delete(apiUrl('/api/queue'));
	const stamp = Date.now();
	const title = `Mobile layout track with an intentionally long title ${stamp}`;
	const artist = `Mobile layout artist with an intentionally long name ${stamp}`;
	const album = `Mobile layout album ${stamp}`;
	const playlistName = `Mobile layout playlist ${stamp}`;
	const [track] = await uploadTracks(page.request, [{ title, artist, album, seconds: 20 }]);
	const playlistResponse = await page.request.post(apiUrl('/api/playlists'), {
		data: { name: playlistName, description: 'Mobile layout coverage' }
	});
	expect(playlistResponse.status(), await playlistResponse.text()).toBe(201);
	const playlist = await playlistResponse.json();
	const addResponse = await page.request.post(apiUrl(`/api/playlists/${playlist.id}/tracks`), {
		data: { trackId: track!.id }
	});
	expect(addResponse.status(), await addResponse.text()).toBe(201);

	const routes: [string, string, string][] = [
		['/', 'Home', 'mobile-home'],
		['/library', 'Songs', 'mobile-library'],
		[`/library/${track!.id}`, title, 'mobile-track-detail'],
		['/artists', 'Songs', 'mobile-artists'],
		[`/artists/${track!.artists[0]!.id}`, artist, 'mobile-artist-detail'],
		['/playlists', 'Playlists', 'mobile-playlists'],
		[`/playlists/${playlist.id}`, playlistName, 'mobile-playlist-detail'],
		['/search', 'Search', 'mobile-search'],
		['/queue', 'Your queue is empty', 'mobile-queue-empty'],
		['/upload', 'Add music', 'mobile-upload'],
		['/settings', 'Settings', 'mobile-settings'],
		['/admin', 'Admin', 'mobile-admin']
	];
	for (const [route, heading, screenshotName] of routes) {
		await gotoAndExpectHeading(page, route, heading);
		if (route === '/') await expect(page.getByText(title).first()).toBeVisible();
		if (route === '/library') await expectDarkSurface(page.getByLabel('Search songs'));
		if (route === '/settings') await expectDarkSurface(page.getByRole('combobox', { name: 'Language' }));
		await expectNoHorizontalOverflow(page);
		await captureAuditScreenshot(page, screenshotName);
	}

	await page.goto(`/library/${track!.id}`);
	await page.getByRole('button', { name: 'Play', exact: true }).click();
	const playerBar = page.getByRole('region', { name: 'Player' });
	await expect(playerBar).toBeVisible();
	await expect(playerBar.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
	await expect(playerBar.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
	await expect(playerBar.getByRole('button', { name: 'Shuffle', exact: true })).toBeHidden();
	await expect(playerBar.getByRole('button', { name: 'Repeat one', exact: true })).toBeHidden();
	const titleBox = await playerBar.getByText(title).boundingBox();
	const pauseBox = await playerBar.getByRole('button', { name: 'Pause', exact: true }).boundingBox();
	expect(titleBox).not.toBeNull();
	expect(pauseBox).not.toBeNull();
	expect(titleBox!.x + titleBox!.width).toBeLessThanOrEqual(pauseBox!.x + 1);
	const playerBox = await playerBar.boundingBox();
	const navigationBox = await navigation.boundingBox();
	expect(playerBox).not.toBeNull();
	expect(navigationBox).not.toBeNull();
	expect(playerBox!.y + playerBox!.height).toBeLessThan(navigationBox!.y);
	expect(playerBox!.x).toBeGreaterThan(0);
	expect(playerBox!.x + playerBox!.width).toBeLessThan(mobileViewport.width);
	for (const buttonName of ['Pause', 'Next']) {
		const box = await playerBar.getByRole('button', { name: buttonName, exact: true }).boundingBox();
		expect(box).not.toBeNull();
		expect(box!.x).toBeGreaterThanOrEqual(0);
		expect(box!.x + box!.width).toBeLessThanOrEqual(mobileViewport.width);
	}
	await captureAuditScreenshot(page, 'mobile-player-bar', false);

	await playerBar.getByRole('button', { name: 'Open player', exact: true }).click();
	const playerDialog = page.getByRole('dialog', { name: title });
	await expect(playerDialog.getByRole('button', { name: 'Shuffle', exact: true })).toBeVisible();
	await expect(playerDialog.getByRole('button', { name: 'Repeat one', exact: true })).toBeVisible();
	await expectNoHorizontalOverflow(page);
	await captureAuditScreenshot(page, 'mobile-full-player', false);

	await expect(playerDialog.getByRole('button', { name: 'Queue', exact: true })).toHaveCount(0);
	await playerDialog.getByRole('button', { name: 'More actions' }).click();
	await expect(page.getByRole('menuitem', { name: 'Clear queue' })).toBeVisible();
	await page.getByRole('menuitem', { name: 'Add to queue' }).click();
	await playerDialog.getByRole('button', { name: 'Close player', exact: true }).click();
	await expect(playerDialog).toBeHidden();
	await expect(playerBar).toBeVisible();
	await navigation.getByRole('link', { name: 'Queue' }).click();
	await expect(page.getByRole('list', { name: 'Up next' }).getByText(title)).toBeVisible();
	await expectNoHorizontalOverflow(page);
	await captureAuditScreenshot(page, 'mobile-queue', false);
});

test('desktop routes and playback chrome remain balanced at wide viewport', async ({ page }) => {
	const desktopViewport = { width: 1440, height: 900 };
	await page.setViewportSize(desktopViewport);
	await authenticatePage(page, 'admin');
	await page.request.delete(apiUrl('/api/queue'));
	const stamp = Date.now();
	const title = `Desktop layout track with an intentionally long title ${stamp}`;
	const artist = `Desktop layout artist ${stamp}`;
	const [track] = await uploadTracks(page.request, [{ title, artist, album: `Desktop layout album ${stamp}`, seconds: 20 }]);

	const routes: [string, string, string][] = [
		['/', 'Home', 'desktop-home'],
		['/library', 'Songs', 'desktop-library'],
		[`/library/${track!.id}`, title, 'desktop-track-detail'],
		['/artists', 'Songs', 'desktop-artists'],
		['/playlists', 'Playlists', 'desktop-playlists'],
		['/search', 'Search', 'desktop-search'],
		['/settings', 'Settings', 'desktop-settings'],
		['/admin', 'Admin', 'desktop-admin']
	];
	for (const [route, heading, screenshotName] of routes) {
		await gotoAndExpectHeading(page, route, heading);
		if (route === '/') await expect(page.getByText(title).first()).toBeVisible();
		await expectNoHorizontalOverflow(page);
		await captureAuditScreenshot(page, screenshotName);
	}

	await page.goto(`/library/${track!.id}`);
	await page.getByRole('button', { name: 'Play', exact: true }).click();
	const playerBar = page.getByRole('region', { name: 'Player' });
	await expect(playerBar).toBeVisible();
	await expect(playerBar.getByRole('button', { name: 'Shuffle', exact: true })).toBeVisible();
	await expect(playerBar.getByRole('button', { name: 'Repeat one', exact: true })).toBeVisible();
	await expect(playerBar.getByLabel('Seek')).toBeVisible();
	await expect(playerBar.getByLabel('Volume')).toBeVisible();
	await captureAuditScreenshot(page, 'desktop-player-bar', false);
});
