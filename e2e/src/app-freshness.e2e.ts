import { expect, test, type Page } from '@playwright/test';
import { addSessionCookies, authenticatePage, defaultTenantId, uploadTrack } from './helpers/api';
import { control } from './helpers/queue';

const navigation = (page: Page) => page.getByRole('navigation', { name: 'Primary navigation' });
const openSection = (page: Page, name: string) => navigation(page).getByRole('link', { name }).click();
const songFilter = (page: Page) => page.getByRole('searchbox', { name: 'Search songs' });

function countDocuments(page: Page) {
	const documents: string[] = [];
	page.on('request', (request) => {
		if (request.isNavigationRequest()) documents.push(request.url());
	});
	return documents;
}

async function releaseNewVersion(page: Page) {
	let checks = 0;
	await page.route('/', async (route) => {
		if (route.request().isNavigationRequest()) return route.continue();
		checks += 1;
		const response = await route.fetch();
		await route.fulfill({ response, body: (await response.text()).replaceAll('/assets/index-', '/assets/index-newer-') });
	});
	return () => checks;
}

const comeBack = (page: Page) =>
	page.evaluate(() => {
		for (const hidden of [true, false]) {
			Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
			document.dispatchEvent(new Event('visibilitychange'));
		}
	});

test.describe('a new version', () => {
	test.use({ serviceWorkers: 'block' });

	test('opens by itself once at launch', async ({ page }) => {
		await addSessionCookies(page, 'member');
		await releaseNewVersion(page);
		const documents = countDocuments(page);
		await page.goto('/library');
		await expect.poll(() => documents.length).toBe(2);
		await expect(page.getByRole('heading', { name: 'Songs', level: 1 })).toBeAttached();
		await page.waitForTimeout(1_500);
		expect(documents).toHaveLength(2);
	});

	test('waits while the app is in use and opens with the next page', async ({ page }) => {
		await authenticatePage(page, 'member');
		await uploadTrack(page.request, { title: `Searchable ${Date.now()}`, seconds: 1 }, defaultTenantId);
		await openSection(page, 'Songs');
		await expect(songFilter(page)).toBeVisible();
		const documents = countDocuments(page);
		const checks = await releaseNewVersion(page);
		await songFilter(page).fill('half typed');
		await comeBack(page);
		await expect.poll(checks).toBeGreaterThan(0);
		await page.waitForTimeout(800);
		expect(documents).toHaveLength(0);
		await expect(songFilter(page)).toHaveValue('half typed');
		await openSection(page, 'Libraries');
		await expect.poll(() => documents.length).toBe(1);
		await expect(page).toHaveURL(/\/libraries$/);
		await expect(page.getByRole('heading', { name: 'Libraries', level: 1 })).toBeVisible();
	});

	test('opens when the listener comes back', async ({ page }) => {
		await authenticatePage(page, 'member');
		await openSection(page, 'Songs');
		await page.waitForLoadState('networkidle');
		const documents = countDocuments(page);
		await releaseNewVersion(page);
		await comeBack(page);
		await expect.poll(() => documents.length).toBe(1);
		await expect(page).toHaveURL(/\/library$/);
	});

	test('never interrupts a playing song', async ({ page }) => {
		await authenticatePage(page, 'member');
		const title = `Uninterrupted ${Date.now()}`;
		await uploadTrack(page.request, { title, seconds: 60 }, defaultTenantId);
		await openSection(page, 'Songs');
		await page.getByRole('button', { name: title }).first().click();
		await expect(control(page, 'Pause')).toBeVisible();
		const documents = countDocuments(page);
		const checks = await releaseNewVersion(page);
		await comeBack(page);
		await expect.poll(checks).toBeGreaterThan(0);
		await openSection(page, 'Libraries');
		await page.waitForTimeout(800);
		expect(documents).toHaveLength(0);
		await expect(page.locator('audio')).toHaveJSProperty('paused', false);
		await control(page, 'Pause').click();
		await openSection(page, 'Home');
		await expect.poll(() => documents.length).toBe(1);
		await expect(control(page, 'Play')).toBeVisible();
	});
});
