import { expect, test } from '@playwright/test';
import { sessionTokens } from './helpers/api';
import { songFile } from './helpers/song-files';
import { startStorageServer, type StorageServer } from './helpers/storage-server';

const songCount = 30;

let server: StorageServer;

test.beforeAll(async () => {
	test.setTimeout(180_000);
	server = await startStorageServer({ limitBytes: 9_000_000_000, requestsPerMinute: 60 });
});

test.afterAll(async () => {
	await server?.close();
});

test('thirty songs are added and put in a playlist within the usual request limit', async ({ page }) => {
	test.setTimeout(300_000);
	await page.context().addCookies([{ name: 'session', value: sessionTokens.member, url: server.origin }]);
	const refused: string[] = [];
	page.on('response', (response) => {
		if (response.status() === 429) refused.push(response.url());
	});
	await page.goto(`${server.origin}/upload`);
	await page.locator('input[type="file"][accept*=".lrc"]').setInputFiles(
		Array.from({ length: songCount }, (_, index) => songFile({ name: `limit-${index}.flac`, frequency: 300 + index, seconds: 1, tags: { title: `Limit ${index}` } }))
	);
	await page.getByRole('button', { name: `Add ${songCount} songs` }).click();
	await expect(page.getByText('Added', { exact: true })).toHaveCount(songCount, { timeout: 200_000 });
	await page.getByRole('button', { name: 'Add to playlist' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'New playlist', exact: true }).click();
	await page.getByRole('dialog').getByLabel('Name').fill('Thirty');
	await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click();
	await expect(page.getByText('Added to Thirty.')).toBeVisible();
	await page.goto(`${server.origin}/playlists`);
	await page.getByRole('link', { name: 'Thirty' }).click();
	await expect(page.getByText(`${songCount} songs`)).toBeVisible();
	expect(refused).toEqual([]);

	const api = await server.as('member');
	const answers = await Promise.all(Array.from({ length: 150 }, () => api.get('/api/home')));
	const limited = answers.find((answer) => answer.status() === 429)!;
	expect(Number(limited.headers()['retry-after'])).toBeGreaterThan(0);
	await api.dispose();
});
