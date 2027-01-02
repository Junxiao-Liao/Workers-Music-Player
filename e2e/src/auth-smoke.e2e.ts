import { expect, test } from '@playwright/test';
import { signInThroughForm } from './helpers/api';

test('signing in opens home without a chooser or library switcher', async ({ page }) => {
	await signInThroughForm(page, 'admin');
	await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
	await expect(page.getByRole('banner').getByRole('button', { name: 'Default' })).toHaveCount(0);
	await page.goto('/tenants');
	await expect(page).toHaveURL(/\/libraries$/);
	await expect(page.getByRole('heading', { name: 'Libraries' })).toBeAttached();
});
