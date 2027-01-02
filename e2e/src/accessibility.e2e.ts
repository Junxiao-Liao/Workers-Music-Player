import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, defaultTenantId, uploadTracks } from './helpers/api';
import { songFile } from './helpers/song-files';
import { chooseFiles, converted, openStrip, stripToggle, uploadRow } from './helpers/uploading';

const viewports = {
	desktop: { width: 1280, height: 800 },
	phone: { width: 390, height: 844 }
} as const;

async function expectAccessible(page: Page, screen: string) {
	await page.evaluate(() => {
		const settles = (animation: Animation) => animation.effect?.getComputedTiming().endTime !== Infinity;
		return Promise.all(document.getAnimations().filter(settles).map((animation) => animation.finished.catch(() => null)));
	});
	const { violations } = await new AxeBuilder({ page }).analyze();
	const blocking = violations
		.filter(({ impact }) => impact === 'serious' || impact === 'critical')
		.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) }));
	expect(blocking, screen).toEqual([]);
}

test.beforeAll(async () => {
	const api = await createApiSession('admin');
	const stamp = Date.now();
	const tracks = await uploadTracks(
		api,
		[
			{ title: `Accessible Two ${stamp}`, artist: 'Accessible Artist', seconds: 40 },
			{ title: `Accessible One ${stamp}`, artist: '王菲', album: '寓言', seconds: 40, lyricsLrc: '[00:00.00]first line\n[00:20.00]second line' }
		],
		defaultTenantId
	);
	const progress = await api.post(apiUrl('/api/playback-events'), {
		data: { events: [{ trackId: tracks[0]!.id, startedAt: new Date().toISOString(), positionMs: 12_000, event: 'progress' }] }
	});
	expect(progress.status(), await progress.text()).toBe(204);
	await api.dispose();
});

for (const colorScheme of ['dark', 'light'] as const) {
	for (const [device, viewport] of Object.entries(viewports)) {
		test(`Home, Songs, Libraries, player and Share have no serious accessibility violations, ${colorScheme} ${device}`, async ({ page }) => {
			await page.setViewportSize(viewport);
			await page.emulateMedia({ colorScheme });
			await authenticatePage(page, 'admin');
			await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
			await expect(page.getByRole('heading', { name: 'Continue listening' })).toBeVisible();
			await expectAccessible(page, 'Home');

			await page.goto('/library');
			if (device === 'phone') await page.getByRole('button', { name: 'Search songs' }).click();
			await page.getByRole('searchbox', { name: 'Search songs' }).fill('Accessible');
			await page.getByRole('row').getByRole('button', { name: /Accessible One/ }).first().click();
			const playerBar = page.getByRole('region', { name: 'Player' });
			await expect(playerBar.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
			await expectAccessible(page, 'Songs with a playing song');

			await playerBar.getByRole('button', { name: 'Open player' }).click();
			const player = page.getByRole('dialog', { name: /Accessible One/ });
			await expect(player).toBeVisible();
			await expect(player.getByRole('button', { name: 'first line' })).toBeVisible();
			await expectAccessible(page, 'Player lyrics');
			if (device === 'phone') await player.getByRole('tab', { name: 'Cover' }).click();
			else await player.getByRole('button', { name: 'Lyrics' }).click();
			await expect(player.getByRole('button', { name: 'first line' })).toBeHidden();
			await expectAccessible(page, 'Player cover');
			if (device === 'desktop') {
				await player.getByRole('button', { name: 'Queue' }).click();
				await expect(player.getByRole('list', { name: 'Queue' })).toBeVisible();
				await expectAccessible(page, 'Player queue');
			}
			await player.getByRole('button', { name: 'Close player' }).click();
			await expect(player).toBeHidden();
			await page.goto('/queue');
			await expect(page.getByRole('list', { name: 'Now playing' })).toContainText('Accessible One');
			await expectAccessible(page, 'Queue');

			await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Libraries' }).click();
			await expect(page.getByRole('heading', { name: 'Libraries', level: 1 })).toBeVisible();
			await expectAccessible(page, 'Libraries');
			await page.getByRole('list', { name: 'Libraries' }).getByRole('link', { name: /Default/ }).click();
			await expect(page.getByRole('heading', { name: 'Default', level: 1 })).toBeVisible();
			await expectAccessible(page, 'Library detail');
			await page.getByRole('button', { name: 'Share', exact: true }).click();
			await expect(page.getByRole('dialog', { name: 'Share Default' }).getByRole('list', { name: 'Access' })).toBeVisible();
			await expectAccessible(page, 'Share');
		});

		test(`adding songs has no serious accessibility violations, ${colorScheme} ${device}`, async ({ page }) => {
			await page.setViewportSize(viewport);
			await page.emulateMedia({ colorScheme });
			await authenticatePage(page, 'admin');
			const held = Promise.withResolvers<void>();
			await page.route('**/api/uploads/song*', async (route) => {
				await held.promise;
				await route.continue();
			});
			const stamp = Date.now();
			await page.goto('/library');
			await chooseFiles(page, [
				songFile({ name: 'heard.flac', frequency: 320, seconds: 1, tags: { title: `Heard ${stamp}` } }),
				{ name: 'broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(4000, 7) }
			]);
			const chooseLibrary = page.getByRole('dialog', { name: 'Add music' });
			await expect(chooseLibrary).toBeVisible();
			await expectAccessible(page, 'Choose upload library');
			await chooseLibrary.getByRole('button', { name: 'Add' }).click();
			await openStrip(page);
			await expect(uploadRow(page, 'broken.mp3').getByRole('alert')).toBeVisible(converted);
			await expect(uploadRow(page, `Heard ${stamp}`)).toContainText('Sending', converted);
			await expectAccessible(page, 'Adding songs');
			await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Libraries' }).click();
			await expectAccessible(page, 'Mark on Songs');
			await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Songs' }).click();
			await openStrip(page);
			held.resolve();
			await expect(stripToggle(page)).toContainText('1 song not added', converted);
			await expectAccessible(page, 'A song that failed');
			await uploadRow(page, 'broken.mp3').getByRole('button', { name: 'Remove' }).click();
			await expect(stripToggle(page)).toBeFocused();
			await expect(stripToggle(page)).toContainText('Added 1 song');
			await expectAccessible(page, 'Songs added');
		});
	}
}
