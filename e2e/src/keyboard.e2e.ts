import { expect, test, type Locator, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, uploadTracks } from './helpers/api';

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
	const [first, second] = await uploadTracks(page.request, [
		{ title: `Keyboard A ${stamp}`, seconds: 30 },
		{ title: `Keyboard B ${stamp}`, seconds: 30 }
	]);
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
