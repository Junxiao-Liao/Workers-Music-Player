import { expect, test } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, uploadTrack } from './helpers/api';
import { createAccount } from './helpers/libraries';

test('settings persist preferences and password validation is enforced', async ({ page }) => {
	await authenticatePage(page, 'admin');
	const reset = await page.request.patch(apiUrl('/api/me/preferences'), {
		data: { language: 'en', theme: 'system', autoPlayNext: true, defaultLibrarySort: 'createdAt:desc' }
	});
	expect(reset.status(), await reset.text()).toBe(200);
	await page.goto('/settings');
	await page.getByRole('combobox', { name: 'Language' }).click();
	await page.getByRole('option', { name: '中文' }).click();
	await page.getByRole('combobox', { name: 'Theme' }).click();
	await page.getByRole('option', { name: 'Dark' }).click();
	await page.getByRole('switch', { name: 'Auto-play next song' }).click();
	await page.getByRole('combobox', { name: 'Default sort order' }).click();
	await page.getByRole('option', { name: 'Title' }).click();
	await page.getByRole('button', { name: 'Save preferences' }).click();
	await expect(page.getByText('偏好已保存。')).toBeVisible();

	const sessionResponse = await page.request.get(apiUrl('/api/auth/session'));
	const session = await sessionResponse.json();
	expect(session.preferences.language).toBe('zh');
	expect(session.preferences.theme).toBe('dark');
	expect(session.preferences.autoPlayNext).toBe(false);
	expect(session.preferences.defaultLibrarySort).toBe('title:asc');

	const restore = await page.request.patch(apiUrl('/api/me/preferences'), {
		data: { language: 'en', theme: 'system', autoPlayNext: true, defaultLibrarySort: 'createdAt:desc' }
	});
	expect(restore.status(), await restore.text()).toBe(200);
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

	await page.goto('/settings/change-password');
	await page.getByLabel('Current password').fill('SeedAdmin123!');
	await page.getByRole('textbox', { name: 'New password', exact: true }).fill('weak');
	await page.getByRole('textbox', { name: 'Confirm new password' }).fill('different');
	await expect(page.getByText('Password is too weak.')).toBeVisible();
	await expect(page.getByText('Passwords do not match.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
});

test('libraries switch from the header and keep the current section', async ({ page }) => {
	await authenticatePage(page, 'admin');
	const api = await createApiSession('admin');
	const track = await uploadTrack(api, { title: `Switch Library ${Date.now()}` });
	await api.dispose();
	const song = page.getByRole('button', { name: track.title });

	await page.goto('/library');
	await expect(song).toBeVisible();
	await page.getByRole('button', { name: 'Default' }).click();
	await page.getByRole('menuitem', { name: 'Secondary' }).click();
	await expect(page.getByRole('button', { name: 'Secondary' })).toBeVisible();
	await expect(page).toHaveURL(/\/library/);
	await expect(page.getByText('No songs yet.')).toBeVisible();
	await expect(song).toHaveCount(0);

	await page.getByRole('button', { name: 'Secondary' }).click();
	await page.getByRole('menuitem', { name: 'Default' }).click();
	await expect(page.getByRole('button', { name: 'Default' })).toBeVisible();
	await expect(song).toBeVisible();
});

test('admin creates, renames, resets and deletes an account', async ({ page }) => {
	await authenticatePage(page, 'admin');
	const stamp = Date.now();
	const username = `e2e-user-${stamp}`;
	const renamed = `e2e-user-renamed-${stamp}`;
	const password = `E2eUser${stamp}!`;

	await page.goto('/admin');
	await expect(page.getByRole('heading', { name: 'Admin' })).toBeVisible();
	await page.getByRole('button', { name: 'Create user' }).click();
	const createUserDialog = page.getByRole('dialog');
	await createUserDialog.getByLabel('Username').fill(username);
	await createUserDialog.getByLabel('Password').fill(password);
	await createUserDialog.getByRole('button', { name: 'Create' }).click();
	await page.getByRole('textbox', { name: 'Search' }).fill(username);
	await expect(page.getByText(username)).toBeVisible();

	const userRow = page.getByRole('listitem').filter({ hasText: username }).first();
	await userRow.getByRole('button', { name: 'Edit user' }).click();
	const editUserDialog = page.getByRole('dialog');
	await editUserDialog.getByLabel('Username').fill(renamed);
	await editUserDialog.getByRole('button', { name: 'Save' }).click();
	await page.getByRole('textbox', { name: 'Search' }).fill(renamed);
	await expect(page.getByText(renamed)).toBeVisible();

	await page.getByRole('listitem').filter({ hasText: renamed }).getByRole('button', { name: 'Reset password' }).click();
	const resetDialog = page.getByRole('dialog');
	await resetDialog.getByLabel('New password').fill(`Reset${stamp}!`);
	await resetDialog.getByRole('button', { name: 'Save' }).click();
	await expect(resetDialog).toBeHidden();

	await page.getByRole('listitem').filter({ hasText: renamed }).getByRole('button', { name: 'Delete user' }).click();
	const deleteUserDialog = page.getByRole('dialog');
	await deleteUserDialog.getByRole('button', { name: 'Delete user', exact: true }).click();
	await expect(page.getByRole('listitem').filter({ hasText: renamed })).toHaveCount(0);
});

test('admin creates, renames, staffs and deletes a library', async ({ page }) => {
	await authenticatePage(page, 'admin');
	const stamp = Date.now();
	const tenantName = `Admin Tenant ${stamp}`;
	const renamedTenant = `Admin Tenant Renamed ${stamp}`;
	const api = await createApiSession('admin');
	const owner = await createAccount(api, 'library-owner');
	await api.dispose();

	await page.goto('/admin');
	await page.getByRole('tab', { name: 'Libraries' }).click();
	await page.getByRole('button', { name: 'Create library' }).click();
	const tenantDialog = page.getByRole('dialog');
	await tenantDialog.getByLabel('Library name').fill(tenantName);
	await tenantDialog.getByLabel('Owner user ID').fill(owner.id);
	await tenantDialog.getByRole('button', { name: 'Create' }).click();
	await page.getByRole('textbox', { name: 'Search' }).fill(tenantName);
	const createdTenantRow = page.getByRole('listitem').filter({ hasText: tenantName }).first();
	await expect(createdTenantRow).toBeVisible();
	await createdTenantRow.getByRole('button', { name: 'Edit library' }).click();
	const editTenantDialog = page.getByRole('dialog');
	await editTenantDialog.getByLabel('Library name').fill(renamedTenant);
	await editTenantDialog.getByRole('button', { name: 'Save' }).click();
	await page.getByRole('textbox', { name: 'Search' }).fill(renamedTenant);
	const tenantRow = page.getByRole('listitem').filter({ hasText: renamedTenant }).first();
	await expect(tenantRow).toBeVisible();
	await tenantRow.getByRole('button', { name: 'Manage people' }).click();
	const membersDialog = page.getByRole('dialog');
	await membersDialog.getByRole('combobox', { name: 'Add person' }).click();
	await page.getByRole('option', { name: 'member' }).click();
	await membersDialog.getByRole('combobox', { name: 'Access' }).click();
	await page.getByRole('option', { name: 'Can listen' }).click();
	await membersDialog.getByRole('button', { name: 'Add' }).click();
	const memberRow = membersDialog.getByRole('listitem').filter({ hasText: 'member' }).first();
	await expect(memberRow).toBeVisible();
	await memberRow.getByRole('combobox').click();
	await page.getByRole('option', { name: 'Can edit', exact: true }).click();
	await memberRow.getByRole('button', { name: 'Remove person' }).click();
	await expect(memberRow).toBeHidden();
	await membersDialog.getByRole('button', { name: 'Cancel' }).click();
	await tenantRow.getByRole('button', { name: 'Delete library' }).click();
	const deleteTenantDialog = page.getByRole('dialog');
	await deleteTenantDialog.getByRole('button', { name: 'Delete library', exact: true }).click();
	await expect(page.getByRole('listitem').filter({ hasText: renamedTenant })).toHaveCount(0);
});

test('admin permanently deletes selected songs', async ({ page }) => {
	await authenticatePage(page, 'admin');
	const api = await createApiSession('admin');
	const track = await uploadTrack(api, { title: `Admin Cleanup ${Date.now()}`, artist: 'Cleanup Artist' });
	await api.dispose();

	await page.goto('/admin');
	await page.getByRole('tab', { name: 'Songs' }).click();
	await page.getByRole('textbox', { name: 'Search' }).fill(track.title);
	const trackRow = page.getByRole('listitem').filter({ hasText: track.title }).first();
	await trackRow.getByRole('checkbox', { name: 'Select song' }).check();
	await page.getByRole('button', { name: /Delete for good/ }).click();
	const deleteDialog = page.getByRole('dialog');
	await deleteDialog.getByRole('button', { name: 'Delete for good', exact: true }).click();
	await expect(page.getByText(track.title)).toBeHidden();
	const gone = await page.request.get(apiUrl(`/api/tracks/${track.id}`));
	expect(gone.status()).toBe(404);
});
