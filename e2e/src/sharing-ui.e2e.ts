import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authenticatePage, createApiSession, signInThroughForm, uploadTrack } from './helpers/api';
import { createAccount, createLibrary, signIn, type Library } from './helpers/libraries';

const peopleIn = (page: Page) => page.getByRole('dialog').getByRole('list', { name: 'Access' });
const accessOf = (page: Page, username: string) => page.getByRole('button', { name: `Access for ${username}` });
const chooseAccess = async (page: Page, username: string, choice: string) => {
	await accessOf(page, username).click();
	await page.getByRole('menuitem', { name: choice }).click();
};
const personRow = (page: Page, username: string) => peopleIn(page).getByRole('listitem').filter({ hasText: username });

const openShare = async (page: Page, { id, name }: Library) => {
	await page.goto(`/libraries/${id}`);
	await page.getByRole('button', { name: 'Share', exact: true }).click();
	const share = page.getByRole('dialog', { name: `Share ${name}` });
	await expect(share).toBeVisible();
	return share;
};

let admin: APIRequestContext;

test.beforeAll(async () => {
	admin = await createApiSession('admin');
});

test.afterAll(async () => {
	await admin.dispose();
});

test('an owner shares a library and every access change reaches the other person', async ({ page, browser }) => {
	const owner = await createAccount(admin, 'owner');
	const friend = await createAccount(admin, 'friend');
	const library = await createLibrary(admin, owner);
	const ownerSession = await signIn(owner);
	const track = await uploadTrack(ownerSession.api, { title: `Shared Song ${Date.now()}` }, library.id);
	await ownerSession.api.dispose();

	await signInThroughForm(page, owner.username);
	const share = await openShare(page, library);
	await expect(personRow(page, owner.username).getByText('Owner', { exact: true })).toBeVisible();
	await expect(personRow(page, owner.username).getByRole('button')).toHaveCount(0);

	await share.getByLabel('Username').fill(`missing-${friend.username}`);
	await share.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(share.getByText('No account with that username.')).toBeVisible();
	await share.getByLabel('Username').fill(friend.username);
	await share.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(accessOf(page, friend.username)).toHaveText('Can listen');

	const friendContext = await browser.newContext();
	const friendPage = await friendContext.newPage();
	await signInThroughForm(friendPage, friend.username);
	await expect(friendPage.getByText(library.name)).toBeVisible();
	await friendPage.goto(`/libraries/${library.id}`);
	await expect(friendPage.getByRole('button', { name: track.title })).toBeVisible();
	await expect(friendPage.getByRole('button', { name: 'Add music' })).toHaveCount(0);
	await expect(friendPage.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0);

	await chooseAccess(page, friend.username, 'Can edit');
	await expect(accessOf(page, friend.username)).toHaveText('Can edit');
	await expect(accessOf(page, friend.username)).toBeEnabled();
	await friendPage.reload();
	await expect(friendPage.getByRole('button', { name: 'Add music' })).toBeVisible();
	await expect(friendPage.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0);

	await chooseAccess(page, friend.username, 'Remove');
	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(accessOf(page, friend.username)).toHaveText('Can edit');
	await friendPage.reload();
	await expect(friendPage.getByRole('button', { name: track.title })).toBeVisible();
	await expect(friendPage.getByRole('button', { name: 'Add music' })).toBeVisible();

	await chooseAccess(page, friend.username, 'Remove');
	await expect(personRow(page, friend.username)).toHaveCount(0);
	await friendPage.reload();
	await expect(friendPage.getByText('No library yet')).toBeVisible();
	await expect(friendPage.getByText(track.title)).toHaveCount(0);
	await friendContext.close();
});

test('a person added back sees the songs even when they load before the session', async ({ page }) => {
	const owner = await createAccount(admin, 'owner');
	const friend = await createAccount(admin, 'friend');
	const shared = await createLibrary(admin, owner, [{ userId: friend.id, role: 'viewer' }]);
	const ownerSession = await signIn(owner);
	const track = await uploadTrack(ownerSession.api, { title: `Returned Song ${Date.now()}` }, shared.id);

	await signInThroughForm(page, friend.username);
	await page.goto('/library');
	await expect(page.getByRole('button', { name: track.title })).toBeVisible();

	const members = `/api/libraries/${shared.id}/members`;
	expect((await ownerSession.api.delete(`${members}/${friend.id}`)).status()).toBe(204);
	expect((await ownerSession.api.post(members, { data: { username: friend.username, role: 'viewer' } })).status()).toBe(201);
	await ownerSession.api.dispose();

	const loaded = page.waitForResponse((response) => response.url().includes('/api/tracks?') && response.ok());
	await page.route('**/api/auth/session*', async (route) => {
		await loaded;
		await route.continue();
	});
	await page.reload();
	await loaded;
	await expect(page.getByRole('button', { name: track.title })).toBeVisible();
});

test('a person removed while browsing lands on what they can still open', async ({ page }) => {
	const owner = await createAccount(admin, 'owner');
	const friend = await createAccount(admin, 'friend');
	const shared = await createLibrary(admin, owner, [{ userId: friend.id, role: 'viewer' }]);
	const ownerSession = await signIn(owner);
	const track = await uploadTrack(ownerSession.api, { title: `Withdrawn Song ${Date.now()}` }, shared.id);

	await signInThroughForm(page, friend.username);
	await expect(page.getByText(shared.name)).toBeVisible();
	const removed = await ownerSession.api.delete(`/api/libraries/${shared.id}/members/${friend.id}`);
	expect(removed.status()).toBe(204);
	await ownerSession.api.dispose();

	await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Songs' }).click();
	await expect(page.getByText('No library yet')).toBeVisible({ timeout: 4_000 });
	await expect(page.getByText(track.title)).toHaveCount(0);
});

test('a library is shared from its own page without touching the others', async ({ page }) => {
	const owner = await createAccount(admin, 'owner');
	const friend = await createAccount(admin, 'friend');
	const [first, second] = [await createLibrary(admin, owner), await createLibrary(admin, owner)];
	await signInThroughForm(page, owner.username);
	const share = await openShare(page, second);
	await share.getByLabel('Username').fill(friend.username);
	await share.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(accessOf(page, friend.username)).toHaveText('Can listen');
	await share.getByRole('button', { name: 'Close' }).click();
	await openShare(page, first);
	await expect(personRow(page, owner.username)).toBeVisible();
	await expect(personRow(page, friend.username)).toHaveCount(0);

	const { api, session } = await signIn(friend);
	expect(session.tenants.map(({ tenantId }) => tenantId)).toEqual([second.id]);
	await api.dispose();
});

test('an admin shares a library they do not belong to', async ({ page }) => {
	const owner = await createAccount(admin, 'owner');
	const friend = await createAccount(admin, 'friend');
	const library = await createLibrary(admin, owner);
	await authenticatePage(page, 'admin');
	const share = await openShare(page, library);
	await share.getByLabel('Username').fill(friend.username);
	await share.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(accessOf(page, friend.username)).toHaveText('Can listen');
	const { api, session } = await signIn(friend);
	expect(session.tenants).toMatchObject([{ tenantId: library.id, role: 'viewer' }]);
	await api.dispose();
});
