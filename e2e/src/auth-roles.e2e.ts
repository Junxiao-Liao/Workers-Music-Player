import { expect, test, type Page } from '@playwright/test';
import { e2ePassword, signInThroughForm } from './helpers/api';

async function persistedLibraryQueryCount(page: Page) {
	return page.evaluate(async () => {
		const databases = await indexedDB.databases();
		if (!databases.some((database) => database.name === 'keyval-store')) return 0;
		const database = await new Promise<IDBDatabase>((resolve, reject) => {
			const request = indexedDB.open('keyval-store');
			request.onerror = () => reject(request.error);
			request.onsuccess = () => resolve(request.result);
		});
		if (!database.objectStoreNames.contains('keyval')) {
			database.close();
			return 0;
		}
		const value = await new Promise<unknown>((resolve, reject) => {
			const request = database.transaction('keyval', 'readonly').objectStore('keyval').get('workers-music-player-library-cache');
			request.onerror = () => reject(request.error);
			request.onsuccess = () => resolve(request.result);
		});
		database.close();
		if (typeof value !== 'string') return 0;
		const persisted = JSON.parse(value) as { clientState?: { queries?: unknown[] } };
		return persisted.clientState?.queries?.length ?? 0;
	});
}

test('invalid credentials are rejected and demo listening is viewer-only', async ({ page }) => {
	await page.goto('/signin');
	await page.getByLabel('Username').fill('admin');
	await page.getByLabel('Password').fill('wrong-password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByText('Wrong username or password.')).toBeVisible();

	await page.getByRole('button', { name: 'Try Demo' }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Add music' })).toHaveCount(0);
	await page.goto('/library');
	await expect(page.getByRole('heading', { name: 'Songs', exact: true })).toBeAttached();
	await expect(page.getByRole('button', { name: 'Add music' })).toHaveCount(0);
	await page.goto('/upload');
	await expect(page).toHaveURL(/\/library$/);
	await expect(page.getByRole('heading', { name: 'Songs', exact: true })).toBeAttached();
	await expect(page.locator('input[type="file"]')).toHaveCount(0);
});

test('members can sign out and are returned to sign-in', async ({ page }) => {
	await signInThroughForm(page, 'member');
	await page.goto('/library');
	await expect.poll(() => persistedLibraryQueryCount(page)).toBeGreaterThan(0);
	await expect.poll(() => page.evaluate(() => window.localStorage.getItem('workers-music-player-session-snapshot'))).not.toBeNull();
	await page.getByRole('button', { name: 'Account' }).click();
	await page.getByRole('menuitem', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/signin$/);
	await expect(page.getByRole('heading', { name: 'Workers Music Player' })).toBeVisible();
	await expect.poll(() => persistedLibraryQueryCount(page)).toBe(0);
	await expect.poll(() => page.evaluate(() => window.localStorage.getItem('workers-music-player-session-snapshot'))).toBeNull();
});

test('typing on sign-in survives a remembered session that has ended', async ({ page, context }) => {
	await signInThroughForm(page, 'member');
	await context.clearCookies();
	const { promise: typed, resolve: finishTyping } = Promise.withResolvers<void>();
	await page.route('**/api/auth/session*', async (route) => {
		await typed;
		await route.continue();
	});
	const checked = page.waitForResponse('**/api/auth/session*');
	await page.goto('/signin');
	await page.getByLabel('Username').fill('member');
	await page.getByLabel('Password').fill(e2ePassword);
	finishTyping();
	expect((await checked).status()).toBe(401);
	await expect.poll(() => page.evaluate(() => window.localStorage.getItem('workers-music-player-session-snapshot'))).toBeNull();
	await expect(page.getByLabel('Username')).toHaveValue('member');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(/\/$/);
	await page.unrouteAll();
	await page.goto('/signin');
	await expect(page).toHaveURL(/\/$/);
});

test('an expired session settles on sign-in', async ({ page, context }) => {
	await signInThroughForm(page, 'member');
	await context.clearCookies();
	const checks: string[] = [];
	page.on('request', (request) => {
		if (new URL(request.url()).pathname === '/api/auth/session') checks.push(request.url());
	});
	await page.goto('/library');
	await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
	await page.getByLabel('Username').fill('member');
	await page.getByLabel('Password').fill(e2ePassword);
	await expect(page.getByLabel('Username')).toHaveValue('member');
	expect(checks.length).toBeLessThanOrEqual(3);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(/\/library/);
});
