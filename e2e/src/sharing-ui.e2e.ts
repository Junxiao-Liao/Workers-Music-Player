import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { createApiSession, signInThroughForm, uploadTrack } from './helpers/api';
import { createAccount, createLibrary, signIn } from './helpers/libraries';

const peopleIn = (page: Page) => page.getByRole('dialog').getByRole('list', { name: 'Access' });
const accessOf = (page: Page, username: string) => page.getByRole('button', { name: `Access for ${username}` });
const chooseAccess = async (page: Page, username: string, choice: string) => {
	await accessOf(page, username).click();
	await page.getByRole('menuitem', { name: choice }).click();
};
const personRow = (page: Page, username: string) => peopleIn(page).getByRole('listitem').filter({ hasText: username });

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
	const track = await uploadTrack(ownerSession.api, { title: `Shared Song ${Date.now()}` });
	await ownerSession.api.dispose();

	await signInThroughForm(page, owner.username);
	await page.getByRole('button', { name: 'Share', exact: true }).click();
	const share = page.getByRole('dialog', { name: `Share ${library.name}` });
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
	await friendPage.goto('/library');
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
	const track = await uploadTrack(ownerSession.api, { title: `Returned Song ${Date.now()}` });

	await signInThroughForm(page, friend.username);
	await page.goto('/library');
	await expect(page.getByRole('button', { name: track.title })).toBeVisible();

	const members = `/api/libraries/${shared.id}/members`;
	expect((await ownerSession.api.delete(`${members}/${friend.id}`)).status()).toBe(204);
	expect((await ownerSession.api.post(members, { data: { username: friend.username, role: 'viewer' } })).status()).toBe(201);
	await ownerSession.api.dispose();

	const refused = page.waitForResponse((response) => response.url().includes('/api/tracks?') && response.status() === 403);
	await page.route('**/api/auth/session*', async (route) => {
		await refused;
		await route.continue();
	});
	await page.reload();
	await refused;
	await expect(page.getByRole('button', { name: track.title })).toBeVisible();
});

test('a person removed while browsing lands on what they can still open', async ({ page }) => {
	const owner = await createAccount(admin, 'owner');
	const friend = await createAccount(admin, 'friend');
	const shared = await createLibrary(admin, owner, [{ userId: friend.id, role: 'viewer' }]);
	const ownerSession = await signIn(owner);
	const track = await uploadTrack(ownerSession.api, { title: `Withdrawn Song ${Date.now()}` });

	await signInThroughForm(page, friend.username);
	await expect(page.getByText(shared.name)).toBeVisible();
	const removed = await ownerSession.api.delete(`/api/libraries/${shared.id}/members/${friend.id}`);
	expect(removed.status()).toBe(204);
	await ownerSession.api.dispose();

	await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Songs' }).click();
	await expect(page.getByText('No library yet')).toBeVisible({ timeout: 4_000 });
	await expect(page.getByText(track.title)).toHaveCount(0);
});

test('sharing stays with the library on screen after another tab switches', async ({ page, context }) => {
	const owner = await createAccount(admin, 'owner');
	const friend = await createAccount(admin, 'friend');
	const [first, second] = [await createLibrary(admin, owner), await createLibrary(admin, owner)];
	await signInThroughForm(page, owner.username);
	const shown = (await page.getByRole('button', { name: first.name }).count()) > 0 ? first : second;
	const other = shown === first ? second : first;

	const otherTab = await context.newPage();
	await otherTab.goto('/');
	await otherTab.getByRole('button', { name: shown.name }).click();
	await otherTab.getByRole('menuitem', { name: other.name }).click();
	await expect(otherTab.getByRole('button', { name: other.name })).toBeVisible();

	await page.getByRole('button', { name: 'Share', exact: true }).click();
	const share = page.getByRole('dialog', { name: `Share ${shown.name}` });
	await share.getByLabel('Username').fill(friend.username);
	await share.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(accessOf(page, friend.username)).toHaveText('Can listen');

	const usernamesIn = async (libraryId: string) => {
		const response = await admin.get(`/api/admin/tenants/${libraryId}/members`);
		const { items } = (await response.json()) as { items: { user: { username: string } }[] };
		return items.map(({ user }) => user.username).sort();
	};
	expect(await usernamesIn(shown.id)).toEqual([owner.username, friend.username].sort());
	expect(await usernamesIn(other.id)).toEqual([owner.username]);
});
