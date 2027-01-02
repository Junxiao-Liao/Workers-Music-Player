import { expect, test, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, uploadTrack, type Track } from './helpers/api';
import { createAccount, createLibrary, signIn } from './helpers/libraries';
import { control, playerBarOf } from './helpers/queue';
import { lyricsFile, songFile } from './helpers/song-files';
import { chooseFiles, converted, openStrip, stripToggle, uploadRow, uploadStrip } from './helpers/uploading';

const navigation = (page: Page) => page.getByRole('navigation', { name: 'Primary navigation' });
const playerOf = (page: Page) => page.getByRole('dialog');

test('a finished batch stays after one of its songs is opened', async ({ page }) => {
	await authenticatePage(page);
	const stamp = Date.now();
	const titles = [`Kept one ${stamp}`, `Kept two ${stamp}`];
	await page.goto('/library');
	await chooseFiles(page, titles.map((title, index) => songFile({ name: `kept-${index}.flac`, frequency: 410 + index * 20, seconds: 1, tags: { title } })));
	await expect(stripToggle(page)).toContainText('Added 2 songs', converted);
	await openStrip(page);
	await uploadRow(page, titles[0]!).getByRole('link').click();
	await expect(page.getByRole('heading', { name: titles[0]! })).toBeVisible();
	await page.goBack();
	await expect(stripToggle(page)).toContainText('Added 2 songs');
	await expect(uploadStrip(page).getByRole('button', { name: 'Play now' })).toBeVisible();
	await openStrip(page);
	await expect(uploadRow(page, titles[1]!)).toBeVisible();
	await navigation(page).getByRole('link', { name: 'Home' }).click();
	await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeAttached();
	await navigation(page).getByRole('link', { name: 'Songs' }).click();
	await expect(page.getByRole('row').filter({ hasText: titles[0]! })).toBeVisible();
	await expect(uploadStrip(page)).toBeHidden();
});

test('a song removed while it is being sent does not stay in the library', async ({ page }) => {
	await authenticatePage(page);
	const title = `Withdrawn ${Date.now()}`;
	const held = Promise.withResolvers<void>();
	const deleted = page.waitForResponse((response) => response.request().method() === 'DELETE' && /\/api\/tracks\/[^/]+$/.test(response.url()));
	await page.route('**/api/uploads/song*', async (route) => {
		const response = await route.fetch();
		await held.promise;
		await route.fulfill({ response });
	});
	await page.goto('/library');
	await chooseFiles(page, [songFile({ name: 'withdrawn.flac', frequency: 530, seconds: 1, tags: { title } })]);
	await openStrip(page);
	await expect(uploadRow(page, title)).toContainText('Sending', converted);
	await uploadRow(page, title).getByRole('button', { name: 'Remove' }).click();
	await expect(uploadStrip(page)).toBeHidden();
	held.resolve();
	expect((await deleted).ok()).toBe(true);
	const { items } = (await (await page.request.get(apiUrl('/api/tracks'), { params: { q: title } })).json()) as { items: Track[] };
	expect(items).toEqual([]);
});

test('uploads rest while another library is open and go on when it is opened again', async ({ page }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'rester');
	const [first, second] = [await createLibrary(admin, owner), await createLibrary(admin, owner)];
	const { api, token } = await signIn(owner);
	await api.post(apiUrl('/api/auth/switch-tenant'), { data: { tenantId: first.id } });
	await page.context().addCookies([{ name: 'session', value: token, url: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' }]);
	const held = Promise.withResolvers<void>();
	let sends = 0;
	await page.route('**/api/uploads/song*', async (route) => {
		sends += 1;
		await held.promise;
		await route.continue().catch(() => undefined);
	});
	await page.goto('/library');
	await chooseFiles(page, [songFile({ name: 'resting.flac', frequency: 470, seconds: 1, tags: { title: 'Resting' } })]);
	await expect.poll(() => sends, converted).toBe(1);

	const switchTo = async (from: string, to: string) => {
		await page.getByRole('button', { name: from }).click();
		await page.getByRole('menuitem', { name: to }).click();
		await expect(page.getByRole('button', { name: to })).toBeVisible();
	};
	await switchTo(first.name, second.name);
	await expect(page.getByText('No songs yet')).toBeVisible();
	await expect(uploadStrip(page)).toBeHidden();
	await page.waitForTimeout(1_000);
	expect(sends).toBe(1);

	held.resolve();
	await switchTo(second.name, first.name);
	await expect(stripToggle(page)).toContainText('Added 1 song', converted);
	expect(sends).toBe(2);
	const { items } = (await (await api.get(apiUrl('/api/tracks'))).json()) as { items: Track[] };
	expect(items.map(({ title }) => title)).toEqual(['Resting']);
	await api.dispose();
	await admin.dispose();
});

test('late lyrics skip a file that could not be used and reach the added song', async ({ page }) => {
	await authenticatePage(page);
	const title = `Namesake ${Date.now()}`;
	await page.goto('/library');
	await chooseFiles(page, [{ name: 'namesake.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(4000, 1) }]);
	await expect(stripToggle(page)).toContainText('1 song not added', converted);
	await chooseFiles(page, [songFile({ name: 'namesake.flac', frequency: 490, seconds: 1, tags: { title } })]);
	await expect(page.getByRole('row').filter({ hasText: title })).toBeVisible(converted);
	await chooseFiles(page, [lyricsFile('namesake.lrc', '[00:00.00]Found its song')]);
	await expect
		.poll(async () => {
			const { items } = (await (await page.request.get(apiUrl('/api/tracks'), { params: { q: title } })).json()) as { items: Track[] };
			return items[0]?.lyricsStatus;
		})
		.toBe('synced');
});

test('View on a failure seen over the player leads to Songs, and Back to the page before', async ({ page }) => {
	await authenticatePage(page);
	const title = `Over player ${Date.now()}`;
	await uploadTrack(page.request, { title, seconds: 30 });
	const held = Promise.withResolvers<void>();
	await page.route('**/api/uploads/space*', async (route) => {
		await held.promise;
		await route.fulfill({ json: { fits: false } });
	});
	await page.goto('/library');
	await page.getByRole('button', { name: title }).first().click();
	await expect(control(page, 'Pause')).toBeVisible();
	await chooseFiles(page, [songFile({ name: 'over.flac', frequency: 510, seconds: 1, tags: { title: 'Refused' } })]);
	await openStrip(page);
	await expect(uploadRow(page, 'Refused')).toContainText('Sending', converted);
	await navigation(page).getByRole('link', { name: 'Home' }).click();
	await playerBarOf(page).getByRole('button', { name: 'Open player' }).click();
	await expect(playerOf(page)).toBeVisible();
	held.resolve();
	await page.getByText('View', { exact: true }).click();
	await expect(page).toHaveURL(/\/library$/);
	await expect(playerOf(page)).toBeHidden();
	await page.goBack();
	await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
	await expect(playerOf(page)).toBeHidden();
});

test('a filter typed just before opening the player is still there after', async ({ page }) => {
	await authenticatePage(page);
	const title = `Filtered ${Date.now()}`;
	await uploadTrack(page.request, { title, seconds: 30 });
	await page.goto('/library');
	await page.getByRole('button', { name: title }).first().click();
	await expect(control(page, 'Pause')).toBeVisible();
	const filter = page.getByRole('searchbox', { name: 'Search songs' });
	await filter.fill(title);
	await playerBarOf(page).getByRole('button', { name: 'Open player' }).click();
	await expect(playerOf(page)).toBeVisible();
	await page.waitForTimeout(600);
	await page.keyboard.press('Escape');
	await expect(playerOf(page)).toBeHidden();
	await expect(filter).toHaveValue(title);
	await expect(page).toHaveURL(/[?&]q=Filtered/);
	await expect(page.getByText('1 song', { exact: true })).toBeVisible();
});

test.describe('after an update', () => {
	test.use({ serviceWorkers: 'block' });

	test('opening Songs never reloads once the page is in use', async ({ page }) => {
		await authenticatePage(page);
		const held = Promise.withResolvers<void>();
		let asked = 0;
		await page.route('**/assets/workers/worker-*.js', async (route) => {
			asked += 1;
			await held.promise;
			await route.fulfill({ status: 404 });
		});
		await page.goto('/library');
		await expect.poll(() => asked).toBeGreaterThan(0);
		const filter = page.getByRole('searchbox', { name: 'Search songs' });
		await filter.click();
		await filter.pressSequentially('half typed');
		const reloads: string[] = [];
		page.on('request', (request) => {
			if (request.isNavigationRequest()) reloads.push(request.url());
		});
		held.resolve();
		await page.waitForTimeout(1_500);
		expect(reloads).toEqual([]);
		await expect(filter).toHaveValue('half typed');
	});
});
