import { expect, test, type Page } from '@playwright/test';
import { authenticatePage, defaultTenantId } from './helpers/api';

test.use({ serviceWorkers: 'block' });

async function dropDuringFirstLoad(page: Page, asset: RegExp) {
	const documents: string[] = [];
	page.on('request', (request) => {
		if (request.isNavigationRequest()) documents.push(request.url());
	});
	await page.route(asset, (route) => (documents.length > 1 ? route.continue() : route.abort('failed')));
	return documents;
}

for (const [part, asset] of [
	['the main script', /\/assets\/index-[^/]+\.js$/],
	['the app frame script', /\/assets\/AppShell-[^/]+\.js$/],
	['the language script', /\/assets\/en-[^/]+\.js$/],
	['a page script', /\/assets\/SongsPage-[^/]+\.js$/]
] as const) {
	test(`the app still opens when ${part} drops during the first load`, async ({ page }) => {
		await authenticatePage(page, 'member');
		const documents = await dropDuringFirstLoad(page, asset);
		await page.goto('/library');
		await expect(page.getByRole('heading', { name: 'Songs' })).toBeVisible();
		expect(documents).toHaveLength(2);
	});
}

test('a page script lost after opening the app still leads to the chosen page', async ({ page }) => {
	await authenticatePage(page, 'member');
	const documents = await dropDuringFirstLoad(page, /\/assets\/LibrariesPage-[^/]+\.js$/);
	await page.goto('/library');
	await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Libraries' }).click();
	await expect(page.getByRole('heading', { name: 'Libraries', level: 1 })).toBeVisible();
	await expect(page).toHaveURL(/\/libraries$/);
	expect(documents).toHaveLength(2);
});

test('a dialog script that drops leaves the page and its audio in place', async ({ page }) => {
	await authenticatePage(page, 'admin');
	const connection = { down: true };
	await page.route(/\/assets\/ShareDialog-[^/]+\.js$/, (route) => (connection.down ? route.abort('failed') : route.continue()));
	await page.goto(`/libraries/${defaultTenantId}`);
	await page.locator('audio').evaluate((element) => element.setAttribute('data-kept', 'true'));
	await page.getByRole('button', { name: 'Share', exact: true }).click();
	await expect(page.getByText('Something went wrong').first()).toBeVisible();
	await expect(page.locator('audio')).toHaveAttribute('data-kept', 'true');
	connection.down = false;
	await page.getByRole('button', { name: 'Share', exact: true }).click();
	await expect(page.getByRole('dialog', { name: 'Share Default' })).toBeVisible();
	await expect(page.locator('audio')).toHaveAttribute('data-kept', 'true');
});
