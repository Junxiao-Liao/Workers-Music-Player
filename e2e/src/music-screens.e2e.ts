import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { createApiSession, uploadTracks } from './helpers/api';
import { createAccount, createLibrary, signIn } from './helpers/libraries';
import { lyricsFile, songFile } from './helpers/song-files';
import { addMusicButton, chooseFiles, converted, openStrip, stripToggle, uploadRow, uploadStrip } from './helpers/uploading';

const looks = [
	{ name: 'desktop-dark', viewport: { width: 1280, height: 800 }, colorScheme: 'dark', hasTouch: false },
	{ name: 'desktop-light', viewport: { width: 1280, height: 800 }, colorScheme: 'light', hasTouch: false },
	{ name: 'phone-dark', viewport: { width: 390, height: 844 }, colorScheme: 'dark', hasTouch: true },
	{ name: 'phone-light', viewport: { width: 390, height: 844 }, colorScheme: 'light', hasTouch: true }
] as const;

const lyrics = '[00:01.00]City lights are fading\n[00:02.00]城市灯光渐暗\n[00:03.00]We keep on driving\n[00:05.00]Until the morning comes';

async function settle(page: Page, name: string) {
	const width = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
	expect(width, name).toBeLessThanOrEqual(0);
	const directory = process.env.VISUAL_AUDIT_DIR;
	if (!directory) return;
	mkdirSync(directory, { recursive: true });
	await page.waitForTimeout(350);
	await page.screenshot({ path: path.join(directory, `${name}.png`) });
}

for (const { name, ...look } of looks) {
	test.describe(name, () => {
		test.use({ ...look, isMobile: look.hasTouch });

		test('adding, editing and sharing out songs fit the screen', async ({ page }) => {
			const admin = await createApiSession('admin');
			const owner = await createAccount(admin, 'screens');
			const [first, second] = [await createLibrary(admin, owner), await createLibrary(admin, owner)];
			await admin.dispose();
			const { api, token } = await signIn(owner);
			await page.context().addCookies([{ name: 'session', value: token, url: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' }]);
			const stamp = `${name} ${Date.now()}`;
			await page.goto(`/libraries/${first.id}`);
			await expect(addMusicButton(page)).toBeVisible();
			await chooseFiles(page, [
				songFile({ name: 'first.flac', frequency: 300, tags: { title: `Night Drive ${stamp}`, artist: 'Mai Kuraki', album: 'Evening Roads' } }),
				lyricsFile('first.lrc', lyrics),
				songFile({ name: 'A recording with an unusually long file name that must be shortened.flac', frequency: 350 }),
				{ name: 'broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(4000, 7) },
				songFile({ name: 'long.flac', frequency: 400, seconds: 240, tags: { title: `Long Way ${stamp}`, artist: '王菲', album: '寓言' } })
			]);
			await openStrip(page);
			await expect(uploadRow(page, 'broken').getByRole('alert')).toBeVisible(converted);
			await expect(uploadRow(page, 'Long Way')).toBeVisible();
			await settle(page, `${name}-upload-adding`);
			await expect(stripToggle(page)).toContainText('1 song not added', { timeout: 60_000 });
			await settle(page, `${name}-upload-failed`);
			await uploadRow(page, 'broken').getByRole('button', { name: 'Remove' }).click();
			await expect(stripToggle(page)).toContainText('Added 3 songs');
			await expect(uploadStrip(page).getByRole('button', { name: 'Play now' })).toBeInViewport({ ratio: 1 });
			await settle(page, `${name}-upload-done`);

			await uploadRow(page, 'Night Drive').getByRole('link').click();
			await expect(page.getByRole('heading', { name: `Night Drive ${stamp}` })).toBeVisible();
			await page.getByRole('button', { name: 'Edit', exact: true }).click();
			await expect(page.getByRole('dialog').getByRole('img', { name: 'Cover' })).toBeVisible();
			await settle(page, `${name}-song-form`);
			await page.getByRole('button', { name: 'Cancel' }).click();
			await expect(page.getByText('City lights are fading')).toBeVisible();
			await settle(page, `${name}-song`);

			await uploadTracks(api, [
				{ title: `Arrange One ${stamp}`, artist: 'Mai Kuraki', album: 'Evening Roads', seconds: 1 },
				{ title: `Arrange Two ${stamp}`, artist: '王菲', album: '寓言', seconds: 1 },
				{ title: `Arrange Three ${stamp}`, artist: 'Portishead', album: null, seconds: 1 }
			], first.id);
			await page.goto('/libraries');
			await expect(page.getByRole('main').getByRole('link', { name: first.name })).toBeVisible();
			await settle(page, `${name}-libraries`);
			await page.goto(`/libraries/${second.id}`);
			await expect(page.getByRole('heading', { name: second.name })).toBeVisible();
			await expect(page.getByRole('heading', { name: 'No songs yet' })).toBeVisible();
			await settle(page, `${name}-library-empty`);
			await page.goto(`/libraries/${first.id}`);
			const arranged = page.getByRole('row').filter({ hasText: 'Arrange Three' });
			await expect(arranged).toBeVisible();
			await settle(page, `${name}-library`);
			await arranged.getByRole('button', { name: 'More actions' }).click();
			await page.getByRole('menuitem', { name: 'Add to library' }).click();
			await expect(page.getByRole('dialog', { name: 'Add to library' }).getByRole('button', { name: second.name })).toBeVisible();
			await settle(page, `${name}-add-to-library`);
			await page.keyboard.press('Escape');

			await page.goto('/library');
			await expect(page.getByRole('row').filter({ hasText: 'Arrange Three' })).toBeVisible();
			await settle(page, `${name}-songs`);
			await chooseFiles(page, [songFile({ name: 'later.flac', frequency: 450 })]);
			await expect(page.getByRole('dialog', { name: 'Add music' }).getByRole('combobox', { name: 'Library' })).toBeVisible();
			await settle(page, `${name}-choose-library`);
			await api.dispose();
		});
	});
}
