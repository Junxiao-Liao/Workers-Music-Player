import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, uploadTracks } from './helpers/api';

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
	const tracks = await uploadTracks(api, [
		{ title: `Accessible Two ${stamp}`, artist: 'Accessible Artist', seconds: 40 },
		{ title: `Accessible One ${stamp}`, artist: '王菲', album: '寓言', seconds: 40, lyricsLrc: '[00:00.00]first line\n[00:20.00]second line' }
	]);
	const playlist = await api.post(apiUrl('/api/playlists'), { data: { name: `Accessible Playlist ${stamp}` } });
	expect(playlist.status(), await playlist.text()).toBe(201);
	const progress = await api.post(apiUrl('/api/playback-events'), {
		data: { events: [{ trackId: tracks[0]!.id, playlistId: null, startedAt: new Date().toISOString(), positionMs: 12_000, event: 'progress' }] }
	});
	expect(progress.status(), await progress.text()).toBe(204);
	await api.dispose();
});

for (const colorScheme of ['dark', 'light'] as const) {
	for (const [device, viewport] of Object.entries(viewports)) {
		test(`Home, Songs, player and Share have no serious accessibility violations, ${colorScheme} ${device}`, async ({ page }) => {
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

			await page.getByRole('button', { name: 'Share', exact: true }).click();
			await expect(page.getByRole('dialog', { name: 'Share Default' }).getByRole('list', { name: 'Access' })).toBeVisible();
			await expectAccessible(page, 'Share');
		});
	}
}
