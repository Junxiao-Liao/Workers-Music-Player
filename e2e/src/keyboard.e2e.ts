import { expect, test, type Locator, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, defaultTenantId, uploadTracks } from './helpers/api';

const isFocused = (target: Locator) => target.evaluateAll((elements) => elements.some((element) => element === document.activeElement));

async function tabTo(page: Page, target: Locator, remaining = 60): Promise<void> {
	if (await isFocused(target)) return;
	expect(remaining, 'reachable with Tab').toBeGreaterThan(0);
	await page.keyboard.press('Tab');
	return tabTo(page, target, remaining - 1);
}

test('a song is found, played and controlled from Songs with the keyboard alone', async ({ page }) => {
	await authenticatePage(page, 'member');
	await page.request.delete(apiUrl('/api/queue'));
	const stamp = Date.now();
	const [first, second] = await uploadTracks(
		page.request,
		[
			{ title: `Keyboard A ${stamp}`, seconds: 30 },
			{ title: `Keyboard B ${stamp}`, seconds: 30 }
		],
		defaultTenantId
	);
	const audio = page.locator('audio');
	const player = page.getByRole('region', { name: 'Player' });

	await page.reload();
	await tabTo(page, page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Songs' }));
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/library/);
	await tabTo(page, page.getByLabel('Search songs'));
	await page.keyboard.type(`Keyboard A ${stamp}`);
	await expect(page.getByRole('button', { name: second!.title })).toHaveCount(0);
	await tabTo(page, page.getByRole('button', { name: first!.title }));
	await page.keyboard.press('Enter');
	await expect(player.getByText(first!.title)).toBeVisible();
	await expect(audio).toHaveJSProperty('paused', false);

	const pause = player.getByRole('button', { name: 'Pause', exact: true });
	await tabTo(page, pause);
	await page.keyboard.press('Space');
	await expect(audio).toHaveJSProperty('paused', true);
	await expect(player.getByRole('button', { name: 'Play', exact: true })).toBeFocused();

	const openPlayer = player.getByRole('button', { name: 'Open player' });
	await tabTo(page, openPlayer, 120);
	await page.keyboard.press('Enter');
	const fullPlayer = page.getByRole('dialog', { name: first!.title });
	await expect(fullPlayer).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(fullPlayer).toBeHidden();
	await expect(openPlayer).toBeFocused();
});

test('a menu opens on its first entry, moves with the arrows and hands focus back', async ({ page }) => {
	await authenticatePage(page, 'member');
	const account = page.getByRole('button', { name: 'Account: member' });
	const menu = page.getByRole('menu');
	await account.focus();
	await page.keyboard.press('Enter');
	await expect(menu.getByRole('menuitem').first()).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(menu.getByRole('menuitem').nth(1)).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(menu).toBeHidden();
	await expect(account).toBeFocused();
	await account.click();
	await expect(menu).toBeVisible();
	await account.click();
	await expect(menu).toBeHidden();
});

test('an icon button shows its name on hover and hides it when pressed', async ({ page }) => {
	await authenticatePage(page, 'admin');
	await page.goto(`/libraries/${defaultTenantId}`);
	const share = page.getByRole('button', { name: 'Share', exact: true });
	const label = page.getByText('Share', { exact: true });
	await expect(share).toBeVisible();
	await expect(async () => {
		await page.mouse.move(600, 600);
		await share.hover();
		await expect(label).toBeVisible({ timeout: 1_500 });
	}).toPass();
	await share.click();
	await expect(label).toBeHidden();
});

test('closing a search on a phone hands focus back and a restored search stays open while edited', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await authenticatePage(page, 'member');
	await page.goto('/library?q=zz');
	const field = page.getByRole('searchbox', { name: 'Search songs' });
	await expect(field).toHaveValue('zz');
	await field.press('End');
	await field.press('Backspace');
	await field.press('Backspace');
	await expect(field).toHaveValue('');
	await expect(field).toBeFocused();
	await page.getByRole('main').getByRole('button', { name: 'Close', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Search songs' })).toBeFocused();
});
