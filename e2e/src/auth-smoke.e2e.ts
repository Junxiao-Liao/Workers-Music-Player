import { expect, test } from '@playwright/test';
import { signInThroughForm } from './helpers/api';

test('signing in opens the last used library without a chooser', async ({ page }) => {
	await signInThroughForm(page, 'admin');
	await expect(page.getByRole('button', { name: 'Default' })).toBeVisible();
	await page.goto('/tenants');
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByRole('heading', { name: 'Home' })).toBeAttached();
});
