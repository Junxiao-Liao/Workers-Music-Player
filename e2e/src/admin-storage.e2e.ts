import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, deleteTrack, uploadTrack } from './helpers/api';
import { createAccount, createLibrary, signIn, type Account, type Library } from './helpers/libraries';

const songRow = (page: Page, list: string, title: string) => page.getByRole('list', { name: list }).getByRole('listitem').filter({ hasText: title });

let admin: APIRequestContext;
let editor: APIRequestContext;
let owner: Account;
let library: Library;

test.beforeAll(async () => {
	admin = await createApiSession('admin');
	owner = await createAccount(admin, 'storage_owner');
	library = await createLibrary(admin, owner);
	editor = (await signIn(owner)).api;
});

test.afterAll(async () => {
	await admin.dispose();
	await editor.dispose();
});

test('storage shows what is used, by which library, and the largest songs', async ({ page }) => {
	const song = await uploadTrack(editor, { title: `Largest ${Date.now()}`, artist: 'Heavy Artist', seconds: 400 });
	await authenticatePage(page, 'admin');
	await page.goto('/admin');
	await page.getByRole('tab', { name: 'Storage' }).click();
	const meter = page.getByRole('meter', { name: 'Storage' });
	await expect(meter).toHaveAttribute('aria-valuetext', /^[\d.]+ (KB |MB )?of 9 GB$/);
	await expect(songRow(page, 'Libraries', library.name)).toContainText('1 song');
	await expect(songRow(page, 'Libraries', library.name)).toContainText('6.4 MB');
	const largest = songRow(page, 'Largest songs', song.title);
	await expect(largest).toContainText(`Heavy Artist · ${library.name}`);
	await expect(largest.locator('[data-sleeve]')).toHaveAttribute('data-sleeve', 'E2E Album');

	await largest.getByRole('button', { name: 'Delete for good' }).click();
	const confirm = page.getByRole('alertdialog');
	await expect(confirm).toContainText(`Delete “${song.title}” for good?`);
	await confirm.getByRole('button', { name: 'Delete for good' }).click();
	await expect(largest).toHaveCount(0);
	expect((await page.request.get(apiUrl(`/api/tracks/${song.id}`))).status()).toBe(404);
});

test('trashed songs are restored or deleted for good, and activity records it', async ({ page }) => {
	const [kept, dropped] = [
		await uploadTrack(editor, { title: `Kept ${Date.now()}` }),
		await uploadTrack(editor, { title: `Dropped ${Date.now()}` })
	];
	const refusedTitle = `Refused ${Date.now()}`;
	const refused = await editor.post('/api/tracks', {
		multipart: { file: { name: 'refused.txt', mimeType: 'text/plain', buffer: Buffer.from('words') }, title: refusedTitle, artistNames: 'Nobody' }
	});
	expect(refused.status()).toBe(415);
	await deleteTrack(editor, kept.id);
	await deleteTrack(editor, dropped.id);

	await authenticatePage(page, 'admin');
	await page.goto('/admin/storage');
	await page.getByRole('tab', { name: /^Trash/ }).click();
	await expect(songRow(page, 'Trash', kept.title)).toContainText('30 days left');
	await expect(songRow(page, 'Trash', kept.title).locator('[data-sleeve]')).toHaveAttribute('data-sleeve', 'E2E Album');
	await songRow(page, 'Trash', kept.title).getByRole('button', { name: 'Restore' }).click();
	await expect(page.getByText(`“${kept.title}” is back in ${library.name}.`)).toBeVisible();
	await expect(songRow(page, 'Trash', kept.title)).toHaveCount(0);
	expect((await editor.get(`/api/tracks/${kept.id}`)).status()).toBe(200);

	await songRow(page, 'Trash', dropped.title).getByRole('button', { name: 'Delete now' }).click();
	await page.getByRole('alertdialog').getByRole('button', { name: 'Delete for good' }).click();
	await expect(songRow(page, 'Trash', dropped.title)).toHaveCount(0);

	await page.getByRole('tab', { name: 'Activity' }).click();
	await expect(page).toHaveURL(/view=activity/);
	const record = (title: string, outcome: string) => songRow(page, 'Activity', title).filter({ hasText: outcome });
	await expect(record(kept.title, `Added · ${owner.username} · ${library.name}`)).toContainText('KB');
	await expect(record(kept.title, `Restored · admin · ${library.name}`)).toHaveCount(1);
	await expect(record(refusedTitle, `Couldn't add · Unsupported file type · ${owner.username}`)).toHaveCount(1);
	await expect(record(dropped.title, `Moved to trash · ${owner.username}`)).toHaveCount(1);
	await expect(record(dropped.title, 'Deleted for good · admin')).toHaveCount(1);
});

test('songs of a deleted library can only be deleted', async ({ page }) => {
	const abandoned = await createLibrary(admin, owner);
	expect((await editor.post('/api/auth/switch-tenant', { data: { tenantId: abandoned.id } })).status()).toBe(200);
	const song = await uploadTrack(editor, { title: `Abandoned ${Date.now()}` });
	expect((await admin.delete(`/api/admin/tenants/${abandoned.id}`)).status()).toBe(204);

	await authenticatePage(page, 'admin');
	await page.goto('/admin/storage?view=trash');
	const row = songRow(page, 'Trash', song.title);
	await expect(row.getByRole('button', { name: 'Delete now' })).toBeVisible();
	await expect(row.getByRole('button', { name: 'Restore' })).toHaveCount(0);
});
