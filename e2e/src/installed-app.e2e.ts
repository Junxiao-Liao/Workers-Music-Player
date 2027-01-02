import { expect, test, type Page } from '@playwright/test';
import { authenticatePage } from './helpers/api';

const cachedPaths = (page: Page) =>
	page.evaluate(async () => {
		const names = await caches.keys();
		const requests = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
		return requests.flat().map(({ url }) => new URL(url).pathname);
	});

async function installApp(page: Page) {
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
		if (navigator.serviceWorker.controller) return;
		await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
	});
}

test('the installed app opens and browses offline', async ({ page, context }) => {
	await authenticatePage(page, 'admin');
	const navigation = page.getByRole('navigation', { name: 'Primary navigation' });
	await installApp(page);
	await navigation.getByRole('link', { name: 'Libraries' }).click();
	await expect(page.getByRole('heading', { name: 'Libraries', level: 1 })).toBeVisible();

	await context.setOffline(true);
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
	await navigation.getByRole('link', { name: 'Songs' }).click();
	await expect(page.getByRole('heading', { name: 'Songs' })).toBeVisible();
	await navigation.getByRole('link', { name: 'Libraries' }).click();
	await expect(page.getByRole('heading', { name: 'Libraries', level: 1 })).toBeVisible();
	await page.goto('/settings');
	await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
});

test('the installed app keeps the song converter out of its offline copy', async ({ page }) => {
	await authenticatePage(page, 'admin');
	await installApp(page);
	const paths = await cachedPaths(page);
	expect(paths.some((path) => path.startsWith('/assets/AppShell-'))).toBe(true);
	expect(paths.filter((path) => path.startsWith('/assets/workers/') || path.endsWith('.wasm'))).toEqual([]);
});

test.describe('a Chinese browser', () => {
	test.use({ locale: 'zh-CN' });

	test('opens the app in Chinese', async ({ page }) => {
		await page.goto('/signin');
		await expect(page.getByRole('button', { name: '登录' })).toBeVisible();
		await expect(page.locator('html')).toHaveAttribute('lang', 'zh');
	});
});
