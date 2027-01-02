import { expect, test, type Locator, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, defaultTenantId, e2ePassword, secondaryTenantId, signInThroughForm, uploadTrack } from './helpers/api';
import { bodyOf, createAccount, createLibrary, signIn, uniqueName } from './helpers/libraries';

type Preferences = { language: string; theme: string; autoPlayNext: boolean; defaultLibrarySort: string };

const row = (scope: Page | Locator, name: string) => scope.getByRole('listitem').filter({ hasText: name });
const actionsFor = (page: Page, name: string) => page.getByRole('button', { name: `Actions for ${name}`, exact: true });

async function act(page: Page, name: string, action: string) {
	await actionsFor(page, name).click();
	await page.getByRole('menuitem', { name: action, exact: true }).click();
}

async function choose(page: Page, field: Locator, query: string, option = query) {
	await field.fill(query);
	await page.getByRole('option', { name: option, exact: true }).click();
}

const preferencesOf = async (page: Page) =>
	(await bodyOf<{ preferences: Preferences }>(await page.request.get(apiUrl('/api/auth/session')), 200)).preferences;

test('each setting is saved and applied as soon as it changes', async ({ page }) => {
	const admin = await createApiSession('admin');
	const person = await createAccount(admin, 'settings');
	await createLibrary(admin, person);
	await admin.dispose();
	await page.emulateMedia({ colorScheme: 'light' });
	await signInThroughForm(page, person.username);
	await page.goto('/settings');
	await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
	await expect(page.getByRole('button', { name: /save/i })).toHaveCount(0);

	await page.getByRole('combobox', { name: 'Theme' }).click();
	await page.getByRole('option', { name: 'Dark' }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await page.getByRole('combobox', { name: 'Sort songs by' }).click();
	await page.getByRole('option', { name: 'Title' }).click();
	await page.getByRole('switch', { name: 'Play next song automatically' }).click();
	await page.getByRole('switch', { name: 'Lyrics on lock screen' }).click();
	await page.getByRole('combobox', { name: 'Language' }).click();
	await page.getByRole('option', { name: '中文' }).click();
	await expect(page.getByRole('heading', { name: '设置' })).toBeVisible();
	await expect.poll(() => preferencesOf(page)).toMatchObject({ language: 'zh', theme: 'dark', autoPlayNext: false, defaultLibrarySort: 'title:asc' });

	await page.reload();
	await expect(page.getByRole('heading', { name: '设置' })).toBeVisible();
	await expect(page.getByRole('switch', { name: '自动播放下一首' })).not.toBeChecked();
	await expect(page.getByRole('switch', { name: '在锁屏显示歌词' })).not.toBeChecked();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('a setting that cannot be saved returns to its previous value', async ({ page }) => {
	const admin = await createApiSession('admin');
	const person = await createAccount(admin, 'settings');
	await createLibrary(admin, person);
	await admin.dispose();
	await signInThroughForm(page, person.username);
	await page.goto('/settings');
	await page.route('**/api/me/preferences', (route) => route.abort());
	const autoPlay = page.getByRole('switch', { name: 'Play next song automatically' });
	await expect(autoPlay).toBeChecked();
	await autoPlay.click();
	await expect(page.getByRole('alert')).toHaveText("Couldn't save.");
	await expect(autoPlay).toBeChecked();

	await page.unroute('**/api/me/preferences');
	await autoPlay.click();
	await expect(autoPlay).not.toBeChecked();
	await expect(page.getByRole('alert')).toHaveCount(0);
	await expect.poll(() => preferencesOf(page)).toMatchObject({ autoPlayNext: false });
});

test('playback stops after a song when the next one should not play', async ({ page }) => {
	const admin = await createApiSession('admin');
	const person = await createAccount(admin, 'settings');
	const library = await createLibrary(admin, person);
	await admin.dispose();
	const session = await signIn(person);
	const stamp = Date.now();
	for (const title of [`A first ${stamp}`, `B second ${stamp}`]) await uploadTrack(session.api, { title, seconds: 2 }, library.id);
	await bodyOf(await session.api.patch('/api/me/preferences', { data: { autoPlayNext: false, defaultLibrarySort: 'title:asc' } }), 200);
	await session.api.dispose();

	await signInThroughForm(page, person.username);
	await page.goto('/library');
	await page.getByRole('button', { name: `A first ${stamp}` }).click();
	const player = page.getByRole('region', { name: 'Player' });
	await expect(player.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
	await expect(player.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
	await expect(player.getByText(`A first ${stamp}`)).toBeVisible();
});

test('a person changes their password and signs in with it', async ({ page }) => {
	const admin = await createApiSession('admin');
	const person = await createAccount(admin, 'password');
	await createLibrary(admin, person);
	await admin.dispose();
	const nextPassword = 'BrandNewSecret42!';
	await signInThroughForm(page, person.username);
	await page.goto('/settings');
	await page.getByRole('link', { name: 'Change password' }).click();
	await expect(page.getByRole('heading', { name: 'Change password' })).toBeVisible();
	const current = page.getByLabel('Current password');
	const next = page.getByRole('textbox', { name: 'New password', exact: true });
	const confirmation = page.getByLabel('Confirm new password');
	const save = page.getByRole('button', { name: 'Save' });
	await expect(save).toBeDisabled();

	await current.fill('not-the-password');
	await next.fill('weak');
	await confirmation.fill('different');
	await save.click();
	await expect(page.getByText('Use at least 12 characters with capitals, numbers and symbols.')).toBeVisible();
	await expect(page.getByText('Passwords do not match.')).toBeVisible();

	await next.fill(nextPassword);
	await confirmation.fill(nextPassword);
	await save.click();
	await expect(page.getByText('Current password is incorrect.')).toBeVisible();
	await current.fill(e2ePassword);
	await save.click();
	await expect(page.getByText('Password updated.')).toBeVisible();
	await expect(page).toHaveURL(/\/settings$/);

	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/signin/);
	await signInThroughForm(page, person.username, nextPassword);
});

test('songs of every library are listed together and narrowed by opening one', async ({ page }) => {
	const api = await createApiSession('admin');
	const stamp = Date.now();
	const songs = [
		{ library: 'Default', track: await uploadTrack(api, { title: `Together One ${stamp}` }, defaultTenantId) },
		{ library: 'Secondary', track: await uploadTrack(api, { title: `Together Two ${stamp}` }, secondaryTenantId) }
	];
	await api.dispose();
	await authenticatePage(page, 'member');
	await page.goto('/library');
	await page.getByRole('searchbox', { name: 'Search songs' }).fill(String(stamp));
	for (const { library, track } of songs) await expect(page.getByRole('row').filter({ hasText: track.title })).toContainText(library);
	for (const { library, track } of songs) {
		await page.goto('/libraries');
		await page.getByRole('main').getByRole('link', { name: library }).click();
		await expect(page.getByRole('button', { name: track.title })).toBeVisible();
		for (const other of songs.filter((song) => song.library !== library)) await expect(page.getByText(other.track.title)).toHaveCount(0);
	}
});

test('an admin adds a person who can listen straight away, then manages the account', async ({ page, browser }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'owner');
	const library = await createLibrary(admin, owner);
	await admin.dispose();
	await authenticatePage(page, 'admin');
	await page.goto('/admin');
	await expect(page).toHaveURL(/\/admin\/people$/);

	const username = uniqueName('new_person');
	await page.getByRole('button', { name: 'Add person' }).click();
	const form = page.getByRole('dialog', { name: 'Add person' });
	await form.getByLabel('Username').fill('not a name');
	await form.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(form.getByText('Use 3–32 letters, numbers, - or _.')).toBeVisible();
	await form.getByLabel('Username').fill(owner.username);
	await form.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(form.getByText('This username is taken.')).toBeVisible();
	await form.getByLabel('Username').fill(username);
	const password = await form.getByLabel('Temporary password').inputValue();
	await choose(page, form.getByRole('combobox', { name: 'Library' }), library.name);
	await form.getByRole('combobox', { name: 'Access' }).click();
	await page.getByRole('option', { name: 'Can edit' }).click();
	await form.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(form).toContainText(username);
	await expect(form).toContainText(password);
	await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
	await form.getByRole('button', { name: 'Copy password' }).click();
	await expect(form.getByRole('button', { name: 'Copied' })).toBeVisible();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(password);
	await form.getByRole('button', { name: 'Done' }).click();
	await expect(form).toBeHidden();
	await expect(page.getByRole('searchbox', { name: 'Search people' })).toHaveValue(username);

	const personContext = await browser.newContext();
	const personPage = await personContext.newPage();
	await signInThroughForm(personPage, username, password);
	await personPage.goto('/libraries');
	await expect(personPage.getByRole('main').getByRole('link', { name: library.name })).toBeVisible();
	await personPage.goto('/library');
	await expect(personPage.getByRole('button', { name: 'Add music' }).first()).toBeVisible();

	await expect(row(page, username)).toContainText(`${library.name} · Can edit`);
	await expect(page.getByRole('list', { name: 'People' }).getByRole('listitem')).toHaveCount(1);
	await act(page, username, 'Deactivate');
	await expect(row(page, username)).toContainText('Deactivated');
	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(row(page, username)).not.toContainText('Deactivated');
	await act(page, username, 'Make admin');
	await expect(row(page, username)).toContainText('Admin');
	await act(page, username, 'Remove admin access');
	await expect(row(page, username)).not.toContainText('Admin');

	await act(page, username, 'Reset password');
	const reset = page.getByRole('dialog', { name: `Reset password for ${username}` });
	await reset.getByLabel('Temporary password').fill('weak');
	await reset.getByRole('button', { name: 'Reset', exact: true }).click();
	await expect(reset.getByText('Use at least 12 characters with capitals, numbers and symbols.')).toBeVisible();
	await reset.getByLabel('Temporary password').fill('Handed-Over-2027');
	await reset.getByRole('button', { name: 'Reset', exact: true }).click();
	await expect(reset).toContainText('Handed-Over-2027');
	await reset.getByRole('button', { name: 'Done' }).click();
	await expect(reset).toBeHidden();
	await signInThroughForm(personPage, username, 'Handed-Over-2027');
	await personContext.close();

	const renamed = uniqueName('renamed');
	await act(page, username, 'Change username');
	const rename = page.getByRole('dialog', { name: 'Change username' });
	await rename.getByLabel('Username').fill(renamed);
	await rename.getByRole('button', { name: 'Save' }).click();
	await expect(rename).toBeHidden();
	await page.getByRole('searchbox', { name: 'Search people' }).fill(renamed);
	await act(page, renamed, 'Remove');
	await page.getByRole('alertdialog').getByRole('button', { name: 'Remove', exact: true }).click();
	await expect(row(page, renamed)).toHaveCount(0);
});

test('an admin cannot lock themselves out from the people list', async ({ page }) => {
	await authenticatePage(page, 'admin');
	await page.goto('/admin/people');
	await page.getByRole('searchbox', { name: 'Search people' }).fill('admin');
	await actionsFor(page, 'admin').click();
	await expect(page.getByRole('menuitem', { name: 'Change username' })).toBeVisible();
	for (const action of ['Deactivate', 'Remove admin access', 'Remove']) {
		await expect(page.getByRole('menuitem', { name: action, exact: true })).toHaveCount(0);
	}
});

test('an admin creates, staffs, renames and deletes a library by name alone', async ({ page }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'library_owner');
	const listener = await createAccount(admin, 'listener');
	const editor = await createAccount(admin, 'editor');
	await authenticatePage(page, 'admin');
	await page.goto('/admin/libraries');

	const name = uniqueName('Family');
	await page.getByRole('button', { name: 'Create library' }).click();
	const form = page.getByRole('dialog', { name: 'Create library' });
	const ownerPicker = form.getByRole('combobox', { name: 'Owner' });
	await expect(ownerPicker).toHaveValue('admin');
	await form.getByLabel('Name').fill('Default');
	await form.getByRole('button', { name: 'Create' }).click();
	await expect(form.getByText('A library with this name already exists.')).toBeVisible();
	await form.getByLabel('Name').fill(name);
	await choose(page, ownerPicker, owner.username);
	const peoplePicker = form.getByRole('combobox', { name: 'Add people' });
	await choose(page, peoplePicker, listener.username);
	await expect(peoplePicker).toHaveValue('');
	await choose(page, peoplePicker, editor.username);
	await form.getByRole('button', { name: `Access for ${editor.username}` }).click();
	await page.getByRole('menuitem', { name: 'Can edit' }).click();
	await form.getByRole('button', { name: 'Create' }).click();
	await expect(form).toBeHidden();

	await page.getByRole('searchbox', { name: 'Search libraries' }).fill(name);
	await expect(row(page, name)).toContainText('3 people');
	await expect(page.getByText(/tnt_|usr_/)).toHaveCount(0);
	const { items } = await bodyOf<{ items: { id: string; name: string }[] }>(await admin.get(`/api/admin/tenants?q=${name}`), 200);
	const members = await bodyOf<{ items: { role: string; user: { username: string } }[] }>(await admin.get(`/api/admin/tenants/${items[0]!.id}/members`), 200);
	expect(Object.fromEntries(members.items.map(({ role, user }) => [user.username, role]))).toEqual({
		[owner.username]: 'owner',
		[listener.username]: 'viewer',
		[editor.username]: 'member'
	});

	await page.getByRole('button', { name, exact: true }).click();
	const people = page.getByRole('dialog', { name: `People in ${name}` });
	await choose(page, people.getByRole('combobox', { name: 'Person' }), 'member', 'member');
	await people.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(people.getByRole('button', { name: 'Access for member: Can listen' })).toBeVisible();
	await people.getByRole('button', { name: 'Access for member: Can listen' }).click();
	await page.getByRole('menuitem', { name: 'Remove' }).click();
	await expect(people.getByRole('button', { name: /Access for member/ })).toHaveCount(0);
	await people.getByRole('button', { name: 'Close' }).click();
	await expect(row(page, name)).toContainText('3 people');

	const renamed = uniqueName('Renamed');
	await act(page, name, 'Rename');
	const rename = page.getByRole('dialog', { name: 'Rename library' });
	await rename.getByLabel('Name').fill(renamed);
	await rename.getByRole('button', { name: 'Save' }).click();
	await expect(rename).toBeHidden();
	await page.getByRole('searchbox', { name: 'Search libraries' }).fill(renamed);
	await act(page, renamed, 'Delete');
	await page.getByRole('alertdialog').getByRole('button', { name: 'Delete library' }).click();
	await expect(page.getByText('No matches')).toBeVisible();
	await admin.dispose();
});

test("an admin sees and changes a person's libraries from the people list", async ({ page }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'owner');
	const [first, second] = [await createLibrary(admin, owner), await createLibrary(admin, owner)];
	const person = await createAccount(admin, 'moved', { tenantId: first.id, role: 'viewer' });
	await admin.dispose();
	await authenticatePage(page, 'admin');
	await page.goto('/admin/people');
	await page.getByRole('searchbox', { name: 'Search people' }).fill(person.username);
	await expect(row(page, person.username)).toContainText(`${first.name} · Can listen`);
	await page.getByRole('button', { name: person.username, exact: true }).click();
	const dialog = page.getByRole('dialog', { name: `Libraries for ${person.username}` });
	await choose(page, dialog.getByRole('combobox', { name: 'Library' }), second.name);
	await dialog.getByRole('button', { name: 'Add', exact: true }).click();
	await dialog.getByRole('button', { name: `Access for ${second.name}: Can listen` }).click();
	await page.getByRole('menuitem', { name: 'Can edit' }).click();
	await expect(dialog.getByRole('button', { name: `Access for ${second.name}: Can edit` })).toBeVisible();
	await dialog.getByRole('button', { name: `Access for ${first.name}: Can listen` }).click();
	await page.getByRole('menuitem', { name: 'Remove' }).click();
	await expect(row(dialog, first.name)).toHaveCount(0);
	await dialog.getByRole('button', { name: 'Close' }).click();
	await expect(row(page, person.username)).toContainText(`${second.name} · Can edit`);
});

test('Admin does not open for anyone else', async ({ page }) => {
	await authenticatePage(page, 'member');
	for (const path of ['/admin', '/admin/people', '/admin/storage']) {
		await page.goto(path);
		await expect(page.getByText('Page not found')).toBeVisible();
		await expect(page.getByRole('tab')).toHaveCount(0);
	}
});
