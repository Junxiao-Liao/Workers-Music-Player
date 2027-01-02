import { expect, test, type Page } from '@playwright/test';
import { addSessionCookies, apiUrl, defaultTenantId, uploadTracks, type Track } from './helpers/api';
import { audioOf, control, playerBarOf, queueOnServer } from './helpers/queue';

const phone = { width: 390, height: 844 };
const desktop = { width: 1280, height: 800 };
const verse = '[00:00.00]Opening line\n[00:30.00]Later line';

const playerOf = (page: Page) => page.getByRole('dialog');
const tabOf = (page: Page, name: 'Lyrics' | 'Cover') => playerOf(page).getByRole('tab', { name });
const lineOf = (page: Page) => playerOf(page).getByRole('button', { name: 'Opening line' });
const scrolled = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

async function uploadPair(page: Page) {
	await addSessionCookies(page, 'member');
	await page.request.delete(apiUrl('/api/queue'));
	const stamp = crypto.randomUUID().slice(0, 8);
	const [sung, silent] = await uploadTracks(
		page.request,
		[
			{ title: `Sung ${stamp}`, artist: `Views Artist ${stamp}`, seconds: 60, lyricsLrc: verse },
			{ title: `Silent ${stamp}`, artist: `Views Artist ${stamp}`, seconds: 60 }
		],
		defaultTenantId
	);
	return { sung: sung!, silent: silent! };
}

async function openPlayer(page: Page) {
	await playerBarOf(page).getByRole('button', { name: 'Open player' }).click();
	await expect(playerOf(page)).toBeVisible();
}

async function closePlayer(page: Page) {
	await playerOf(page).getByRole('button', { name: 'Close player' }).click();
	await expect(playerOf(page)).toBeHidden();
}

async function openOn(page: Page, path: string, songs: readonly Track[]) {
	await queueOnServer(page, songs);
	await page.goto(path);
	await expect(playerBarOf(page).getByText(songs[0]!.title)).toBeVisible();
	await openPlayer(page);
}

test('the phone player opens on lyrics every time and keeps its controls in place', async ({ page }) => {
	await page.setViewportSize(phone);
	const { sung, silent } = await uploadPair(page);
	await openOn(page, '/library', [sung, silent]);
	await expect(tabOf(page, 'Lyrics')).toHaveAttribute('aria-selected', 'true');
	await expect(lineOf(page)).toBeVisible();

	const places = async () =>
		Promise.all(
			[
				playerOf(page).getByRole('heading', { name: sung.title }),
				playerOf(page).getByRole('slider', { name: 'Seek' }),
				...['Shuffle', 'Previous', 'Play', 'Next', 'Repeat one'].map((name) => playerOf(page).getByRole('button', { name, exact: true }))
			].map((part) => part.boundingBox())
		);
	await expect.poll(async () => (await playerOf(page).boundingBox())?.y).toBe(0);
	const onLyrics = await places();
	await tabOf(page, 'Cover').click();
	await expect(lineOf(page)).toBeHidden();
	await expect(playerOf(page).getByRole('tabpanel', { name: 'Cover' })).toBeVisible();
	expect(await places()).toEqual(onLyrics);
	const row = onLyrics.slice(2).map((box) => Math.round(box!.y + box!.height / 2));
	expect(new Set(row).size).toBe(1);

	await closePlayer(page);
	await openPlayer(page);
	await expect(lineOf(page)).toBeVisible();
	await tabOf(page, 'Cover').click();
	await closePlayer(page);
	await page.reload();
	await openPlayer(page);
	await expect(lineOf(page)).toBeVisible();
});

test('arrow keys move between the two views without changing the song', async ({ page }) => {
	await page.setViewportSize(phone);
	const { sung, silent } = await uploadPair(page);
	await openOn(page, '/library', [sung, silent]);
	await tabOf(page, 'Lyrics').focus();
	await page.keyboard.press('ArrowRight');
	await expect(tabOf(page, 'Cover')).toBeFocused();
	await expect(tabOf(page, 'Cover')).toHaveAttribute('aria-selected', 'true');
	await expect(playerOf(page).getByRole('tabpanel', { name: 'Cover' })).toBeVisible();
	await page.keyboard.press('ArrowLeft');
	await expect(lineOf(page)).toBeVisible();
	await expect(playerOf(page).getByRole('heading', { name: sung.title })).toBeVisible();
});

test('a song without lyrics shows its cover until one with lyrics plays', async ({ page }) => {
	await page.setViewportSize(phone);
	const { sung, silent } = await uploadPair(page);
	await openOn(page, '/library', [silent, sung]);
	const next = playerOf(page).getByRole('button', { name: 'Next', exact: true });
	await expect(tabOf(page, 'Cover')).toHaveAttribute('aria-selected', 'true');
	await expect(tabOf(page, 'Lyrics')).toBeDisabled();
	await next.click();
	await expect(lineOf(page)).toBeVisible();
	await tabOf(page, 'Cover').click();
	await next.click();
	await expect(playerOf(page).getByRole('heading', { name: silent.title })).toBeVisible();
	await next.click();
	await expect(playerOf(page).getByRole('heading', { name: sung.title })).toBeVisible();
	await expect(tabOf(page, 'Cover')).toHaveAttribute('aria-selected', 'true');
});

test('the desktop player opens on lyrics, and on the cover without them', async ({ page }) => {
	await page.setViewportSize(desktop);
	await page.addInitScript(() => localStorage.setItem('workers-music-player-player-view', JSON.stringify({ state: { stage: 'queue' }, version: 1 })));
	const { sung, silent } = await uploadPair(page);
	await openOn(page, '/library', [sung, silent]);
	await expect(lineOf(page)).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem('workers-music-player-player-view'))).toBeNull();
	const showQueue = playerOf(page).getByRole('button', { name: 'Queue', exact: true });
	await showQueue.click();
	await expect(playerOf(page).getByRole('list', { name: 'Queue' })).toContainText(silent.title);
	await showQueue.click();
	await expect(lineOf(page)).toBeVisible();
	await playerOf(page).getByRole('button', { name: 'Next', exact: true }).click();
	await expect(playerOf(page).getByRole('heading', { name: silent.title })).toBeVisible();
	await expect(playerOf(page).getByRole('list', { name: 'Queue' })).toHaveCount(0);
	await expect(showQueue).toHaveAttribute('aria-pressed', 'false');
});

for (const [device, viewport] of Object.entries({ phone, desktop })) {
	test(`Back closes the player and leaves the page where it was, ${device}`, async ({ page }) => {
		await page.setViewportSize({ ...viewport, height: 500 });
		const { sung, silent } = await uploadPair(page);
		await uploadTracks(page.request, Array.from({ length: 14 }, (_, index) => ({ title: `Filler ${index}`, seconds: 0.2 })), defaultTenantId);
		await queueOnServer(page, [sung, silent]);
		await page.goto('/libraries');
		await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Songs' }).click();
		await expect(playerBarOf(page)).toBeVisible();
		await expect(page.getByRole('row').nth(8)).toBeAttached();
		await page.evaluate(() => window.scrollTo(0, 320));
		await expect.poll(() => scrolled(page)).toBe(320);

		await openPlayer(page);
		await page.goBack();
		await expect(playerOf(page)).toBeHidden();
		await expect(page).toHaveURL(/\/library$/);
		expect(await scrolled(page)).toBe(320);

		await page.goForward();
		await expect(playerOf(page)).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(playerOf(page)).toBeHidden();
		expect(await scrolled(page)).toBe(320);

		await openPlayer(page);
		await page.reload();
		await expect(playerOf(page)).toBeVisible();
		await closePlayer(page);
		await expect(page).toHaveURL(/\/library$/);
		await page.goBack();
		await expect(page).toHaveURL(/\/libraries$/);
		await expect(playerOf(page)).toHaveCount(0);
	});
}

test('links in the player lead to their page, and Back to the one before', async ({ page }) => {
	await page.setViewportSize(phone);
	const { sung, silent } = await uploadPair(page);
	await openOn(page, '/libraries', [sung, silent]);
	const artist = sung.artists[0]!;
	await playerOf(page).getByRole('link', { name: artist.name }).click();
	await expect(page).toHaveURL(new RegExp(`/artists/${artist.id}$`));
	await expect(page.getByRole('heading', { name: artist.name })).toBeVisible();
	await expect(playerOf(page)).toBeHidden();

	await openPlayer(page);
	await playerOf(page).getByRole('link', { name: artist.name }).click();
	await expect(playerOf(page)).toBeHidden();
	await expect(page).toHaveURL(new RegExp(`/artists/${artist.id}$`));

	await openPlayer(page);
	await playerOf(page).getByRole('button', { name: 'More actions' }).click();
	await page.getByRole('menuitem', { name: 'Details' }).click();
	await expect(page).toHaveURL(new RegExp(`/library/${sung.id}$`));
	await expect(playerOf(page)).toBeHidden();
	await page.goBack();
	await expect(page).toHaveURL(new RegExp(`/artists/${artist.id}$`));
	await expect(playerOf(page)).toBeHidden();
	await page.goBack();
	await expect(page).toHaveURL(/\/libraries$/);
});

test('clearing the last song closes the player and forgets its place in history', async ({ page }) => {
	await page.setViewportSize(phone);
	const { sung } = await uploadPair(page);
	await queueOnServer(page, [sung]);
	await page.goto('/library');
	await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Libraries' }).click();
	await expect(page).toHaveURL(/\/libraries$/);
	await openPlayer(page);
	await playerOf(page).getByRole('button', { name: 'More actions' }).click();
	await page.getByRole('menuitem', { name: 'Clear queue' }).click();
	await expect(page.getByRole('dialog', { name: sung.title })).toBeHidden();
	await expect(page).toHaveURL(/\/libraries$/);
	await page.goBack();
	await expect(page).toHaveURL(/\/library$/);
});

test.describe('a phone held by touch', () => {
	test.use({ viewport: phone, isMobile: true, hasTouch: true });

	test('swiping from the edge or down closes only the player', async ({ page }) => {
		const { sung, silent } = await uploadPair(page);
		await queueOnServer(page, [sung, silent]);
		await page.goto('/libraries');
		await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Songs' }).tap();
		await expect(page).toHaveURL(/\/library$/);
		const touch = await page.context().newCDPSession(page);
		const swipe = async (points: readonly { x: number; y: number }[]) => {
			const [first, ...rest] = points;
			await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first!] });
			for (const point of rest) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
			await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		};
		for (const path of [
			[5, 60, 120, 200].map((x) => ({ x, y: 600 })),
			[640, 680, 740, 800, 840].map((y) => ({ x: 200, y }))
		]) {
			await openPlayer(page);
			await expect(lineOf(page)).toBeVisible();
			await page.waitForTimeout(400);
			await swipe(path);
			await expect(playerOf(page)).toBeHidden();
			await expect(page).toHaveURL(/\/library$/);
		}
		await page.goBack();
		await expect(page).toHaveURL(/\/libraries$/);
		await control(page, 'Play').tap();
		await expect(audioOf(page)).toHaveJSProperty('paused', false);
	});
});
