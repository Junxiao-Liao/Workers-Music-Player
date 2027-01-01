import { expect, test } from '@playwright/test';
import { addSessionCookies, type Track } from './helpers/api';
import { audioOf, control, expectQueue, expectServerQueue, leaveUnversionedState, openQueue, queueOnServer, shownTitles, titlesOf, uploadSongs } from './helpers/queue';

test('a saved song that no longer loads does not replace the queue from another device', async ({ page }) => {
	const songs = await uploadSongs(page, ['Old', 'Older', 'New', 'Newer']);
	const [old, older, fresh, fresher] = songs as [Track, Track, Track, Track];
	await queueOnServer(page, [fresh, fresher]);
	await leaveUnversionedState(page, [old, older], 0, 'off');
	const held = Promise.withResolvers<void>();
	await page.route((url) => url.pathname === '/api/queue', async (route) => {
		await held.promise;
		await route.continue();
	});
	await page.route(`**/api/tracks/${old.id}/stream*`, (route) => route.fulfill({ status: 404, body: '' }));
	await addSessionCookies(page, 'member');
	await page.goto('/library');
	await expect(audioOf(page)).toHaveAttribute('data-track-id', older.id);
	held.resolve();
	await control(page, 'Queue').click();
	await expectQueue(page, [fresh, fresher]);
	await page.waitForTimeout(600);
	await expectServerQueue(page, [fresh, fresher]);
});

test('a queue saved earlier with shuffle on opens in order, ready to be shuffled', async ({ page }) => {
	const songs = await uploadSongs(page, ['Aspen', 'Brook', 'Cliff', 'Delta', 'Ember', 'Frost', 'Grove', 'Heath']);
	await leaveUnversionedState(page, songs, 0, 'off', true);
	await page.route((url) => url.pathname === '/api/queue', (route) => route.abort());
	await openQueue(page);
	await expectQueue(page, songs);
	await expect(control(page, 'Shuffle')).toHaveAttribute('aria-pressed', 'false');
	await control(page, 'Shuffle').click();
	await expect.poll(() => shownTitles(page, songs)).not.toEqual(titlesOf(songs));
});
