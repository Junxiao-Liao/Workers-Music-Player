import { expect, test, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, defaultTenantId, secondaryTenantId, uploadTracks } from './helpers/api';
import { songFile } from './helpers/song-files';
import { chooseFiles, converted, openStrip, stripToggle, uploadRow, uploadStrip } from './helpers/uploading';

async function expectInsideViewport(page: Page) {
	const { content, viewport } = await page.evaluate(() => ({
		content: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
		viewport: window.innerWidth
	}));
	expect(content).toBeLessThanOrEqual(viewport);
}

for (const width of [320, 390]) {
	test.describe(`phone ${width}px wide`, () => {
		test.use({ viewport: { width, height: 740 }, isMobile: true, hasTouch: true });

		test('Home and Songs fit the screen and a tapped song plays', async ({ page }) => {
			await authenticatePage(page, 'member');
			await page.request.delete(apiUrl('/api/queue'));
			const stamp = Date.now();
			const [latin, chinese] = await uploadTracks(
				page.request,
				[
					{ title: `An unusually long song title that never seems to reach its end ${stamp}`, artist: 'An orchestra with an equally long name', album: `Phone Latin ${stamp}`, seconds: 20 },
					{ title: `一首名字特别特别长的歌曲用来检查手机屏幕上的排版${stamp}`, artist: '万能青年旅店', album: `Phone Chinese ${stamp}`, seconds: 20 }
				],
				defaultTenantId
			);

			await page.goto('/');
			await expect(page.getByText(latin!.title).first()).toBeVisible();
			await expectInsideViewport(page);

			await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Songs' }).tap();
			await expect(page).toHaveURL(/\/library/);
			await expect(page.getByRole('button', { name: chinese!.title })).toBeVisible();
			await expectInsideViewport(page);

			await page.getByRole('button', { name: chinese!.title }).tap();
			const player = page.getByRole('region', { name: 'Player' });
			await expect(player.getByText(chinese!.title)).toBeVisible();
			await expect(player.getByRole('button', { name: 'Pause', exact: true })).toBeInViewport({ ratio: 1 });
			await expect(page.locator('audio')).toHaveJSProperty('paused', false);
			await expectInsideViewport(page);
		});

		test('adding songs fits the screen with controls big enough to tap', async ({ page }) => {
			await authenticatePage(page, 'admin');
			await page.goto('/library');
			await chooseFiles(page, [
				songFile({ name: 'a.flac', frequency: 310, seconds: 1, tags: { title: `一首名字特别特别长的歌曲 ${Date.now()}`, artist: 'An orchestra with a long name' } }),
				{ name: 'an unusually long name for a broken file.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(4000, 7) }
			]);
			await page.getByRole('dialog', { name: 'Add music' }).getByRole('button', { name: 'Add' }).tap();
			await expect(stripToggle(page)).toContainText('1 song not added', converted);
			await openStrip(page);
			const remove = uploadRow(page, 'broken file').getByRole('button', { name: 'Remove' });
			const box = await remove.boundingBox();
			expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
			await remove.tap();
			for (const name of ['Play now', 'Add to library', 'Dismiss']) {
				await expect(uploadStrip(page).getByRole('button', { name })).toBeInViewport({ ratio: 1 });
			}
			const edge = (await uploadStrip(page).boundingBox())!;
			const last = (await uploadStrip(page).getByRole('button', { name: 'Add to library' }).boundingBox())!;
			expect(last.x + last.width).toBeLessThanOrEqual(edge.x + edge.width);
			await expectInsideViewport(page);
		});
	});
}

test.describe('new songs on Home', () => {
	test.use({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true });

	test('a song added since the last visit is the first one in view', async ({ page }) => {
		await authenticatePage(page, 'member');
		const stamp = Date.now();
		await uploadTracks(page.request, Array.from({ length: 6 }, (_, index) => ({ title: `Earlier ${index} ${stamp}`, seconds: 1 })), defaultTenantId);
		await page.reload();
		const newest = (title: string) => page.getByRole('button', { name: title });
		await expect(newest(`Earlier 5 ${stamp}`)).toBeInViewport({ ratio: 1 });
		await uploadTracks(page.request, [{ title: `Newest ${stamp}`, seconds: 1 }], defaultTenantId);
		await page.clock.install();
		await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Search' }).tap();
		await page.clock.fastForward(60_000);
		await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Home' }).tap();
		await expect(newest(`Newest ${stamp}`)).toBeInViewport({ ratio: 1 });
	});
});

test.describe('a swipe in from the edge', () => {
	test.use({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true });

	test('leads from a song back to Songs', async ({ page }) => {
		await authenticatePage(page, 'member');
		const [song] = await uploadTracks(page.request, [{ title: `Swiped ${Date.now()}`, seconds: 1 }], defaultTenantId);
		await page.goto(`/library/${song!.id}`);
		await expect(page.getByRole('heading', { name: song!.title })).toBeVisible();
		const touch = await page.context().newCDPSession(page);
		const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
			touch.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: 400 }] });
		await expect(async () => {
			await send('touchStart', 5);
			for (const x of [40, 90, 150]) await send('touchMove', x);
			await send('touchEnd');
			await expect(page).toHaveURL(/\/library$/, { timeout: 1_000 });
		}).toPass();
	});
});

test.describe('phone sorting and song actions across libraries', () => {
	test.use({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true });

	test('Sort lists every column and Add to library appears only when another editable library exists', async ({ page }) => {
		const admin = await createApiSession('admin');
		const stamp = Date.now();
		const [defaultSong] = await uploadTracks(admin, [{ title: `Phone Owned ${stamp}`, seconds: 1 }], defaultTenantId);
		const [secondarySong] = await uploadTracks(admin, [{ title: `Phone Viewed ${stamp}`, seconds: 1 }], secondaryTenantId);
		await admin.dispose();

		await authenticatePage(page, 'member');
		await page.goto('/library');
		await page.getByRole('button', { name: 'Sort', exact: true }).tap();
		const sortMenu = page.getByRole('menu');
		await expect(sortMenu.getByRole('menuitem')).toHaveText(['Title', 'Artist', 'Album', 'Library', 'Added', 'Time']);
		await sortMenu.getByRole('menuitem', { name: 'Title' }).tap();
		await expect(page).toHaveURL(/\?sort=title(?::|%3A)asc$/);
		await page.getByRole('button', { name: 'Sort', exact: true }).tap();
		await expect(page.getByRole('menu').getByRole('menuitem', { name: 'Title' })).toHaveAttribute('aria-current', 'true');
		await page.getByRole('menu').getByRole('menuitem', { name: 'Title' }).tap();
		await expect(page).toHaveURL(/\?sort=title(?::|%3A)desc$/);

		await page.getByRole('button', { name: 'Search songs' }).tap();
		await page.getByRole('searchbox', { name: 'Search songs' }).fill(`Phone Owned ${stamp}`);
		await page.getByRole('row').filter({ hasText: defaultSong!.title }).getByRole('button', { name: 'More actions' }).tap();
		await expect(page.getByRole('menu')).toBeVisible();
		await expect(page.getByRole('menuitem', { name: 'Add to library' })).toHaveCount(0);
		await page.keyboard.press('Escape');

		await page.getByRole('searchbox', { name: 'Search songs' }).fill(`Phone Viewed ${stamp}`);
		await page.getByRole('row').filter({ hasText: secondarySong!.title }).getByRole('button', { name: 'More actions' }).tap();
		await expect(page.getByRole('menuitem', { name: 'Add to library' })).toBeVisible();
	});
});
