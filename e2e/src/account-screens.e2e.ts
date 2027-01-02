import { mkdirSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authenticatePage, createApiSession, deleteTrack, signInThroughForm, uploadTrack } from './helpers/api';
import { bodyOf, createAccount, createLibrary, signIn, type Library } from './helpers/libraries';

const viewports = {
	desktop: { width: 1440, height: 900 },
	phone: { width: 390, height: 844 },
	narrow: { width: 320, height: 700 }
} as const;

let admin: APIRequestContext;
let library: Library;

async function expectSound(page: Page, name: string) {
	await page.evaluate(() => {
		const settles = (animation: Animation) => animation.effect?.getComputedTiming().endTime !== Infinity;
		return Promise.all(document.getAnimations().filter(settles).map((animation) => animation.finished.catch(() => null)));
	});
	const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
	expect(overflow, name).toBeLessThanOrEqual(0);
	if (process.env.VISUAL_AUDIT_DIR) {
		mkdirSync(process.env.VISUAL_AUDIT_DIR, { recursive: true });
		await page.screenshot({ path: path.join(process.env.VISUAL_AUDIT_DIR, `${name}.png`) });
	}
	const { violations } = await new AxeBuilder({ page }).analyze();
	const blocking = violations.filter(({ impact }) => impact === 'serious' || impact === 'critical').map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }));
	expect(blocking, name).toEqual([]);
}

test.beforeAll(async () => {
	admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'mei');
	const listener = await createAccount(admin, 'grandma');
	library = await createLibrary(admin, owner, [{ userId: listener.id, role: 'viewer' }]);
	const { api } = await signIn(owner);
	for (const [title, artist, seconds] of [['Weird Fishes/Arpeggi', 'Radiohead', 120], ['寒武纪', '王菲', 60], ['Roads', 'Portishead', 30]] as const) {
		await uploadTrack(api, { title, artist, seconds }, library.id);
	}
	const trashed = await uploadTrack(api, { title: 'A song with a title much too long to fit on one line of any phone', artist: 'Nina Simone', seconds: 5 }, library.id);
	await deleteTrack(api, trashed.id);
	await api.dispose();
});

test.afterAll(async () => {
	await admin.dispose();
});

for (const colorScheme of ['dark', 'light'] as const) {
	for (const [device, viewport] of Object.entries(viewports)) {
		test(`Settings, Change password and Admin fit and stay accessible, ${colorScheme} ${device}`, async ({ page }) => {
			const inspect = (name: string) => expectSound(page, `${name}-${colorScheme}-${device}`);
			await page.setViewportSize(viewport);
			await page.emulateMedia({ colorScheme });
			await authenticatePage(page, 'admin');
			await page.goto('/settings');
			await expect(page.getByRole('switch', { name: 'Lyrics on lock screen' })).toBeVisible();
			await inspect('settings');
			await page.goto('/settings/change-password');
			await page.getByRole('textbox', { name: 'New password', exact: true }).fill('weak');
			await page.getByLabel('Confirm new password').fill('other');
			await page.getByLabel('Current password').focus();
			await inspect('change-password');

			await page.goto('/admin/people');
			await expect(page.getByRole('list', { name: 'People' })).toBeVisible();
			await inspect('people');
			await page.getByRole('button', { name: 'Add person' }).click();
			await expect(page.getByRole('dialog')).toBeVisible();
			await inspect('add-person');

			await page.goto('/admin/libraries');
			await page.getByRole('searchbox', { name: 'Search libraries' }).fill(library.name);
			const row = page.getByRole('button', { name: library.name, exact: true });
			await expect(row).toBeVisible();
			await inspect('libraries');
			await row.click();
			await expect(page.getByRole('dialog').getByRole('list', { name: 'Access' })).toBeVisible();
			await inspect('library-people');
			await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
			await page.getByRole('button', { name: 'Create library' }).click();
			const invite = page.getByRole('dialog').getByRole('combobox', { name: 'Add people' });
			await invite.fill('member');
			await page.getByRole('option', { name: 'member', exact: true }).click();
			await expect(page.getByRole('dialog').getByRole('list', { name: 'People' })).toBeVisible();
			await inspect('create-library');

			await page.goto('/admin/storage');
			await expect(page.getByRole('meter')).toBeVisible();
			await inspect('storage');
			await page.getByRole('tab', { name: 'Activity' }).click();
			await expect(page.getByRole('list', { name: 'Activity' })).toBeVisible();
			await inspect('activity');
			await page.getByRole('tab', { name: /^Trash/ }).click();
			await expect(page.getByRole('list', { name: 'Trash' })).toBeVisible();
			await inspect('trash');
		});
	}
}

test('Settings and Admin read fully in Chinese on a phone', async ({ page }) => {
	const person = await createAccount(admin, 'zh_admin', { tenantId: library.id, role: 'viewer' });
	await bodyOf(await admin.patch(`/api/admin/users/${person.id}`, { data: { isAdmin: true } }), 200);
	await page.setViewportSize(viewports.phone);
	await signInThroughForm(page, person.username);
	await bodyOf(await page.request.patch('/api/me/preferences', { data: { language: 'zh' } }), 200);
	const words = async () => (await page.getByRole('main').innerText()).replaceAll(library.name, '').replaceAll(person.username, '');
	await page.goto('/settings');
	await expect(page.getByRole('heading', { name: '设置' })).toBeVisible();
	expect(await words()).not.toMatch(/Settings|Playback|Theme|Songs|password/i);
	await expectSound(page, 'settings-zh-phone');
	await page.goto('/admin/people');
	await expect(page.getByRole('tab', { name: '人员' })).toBeVisible();
	await page.getByRole('button', { name: '添加人员' }).click();
	await expect(page.getByRole('dialog', { name: '添加人员' }).getByLabel('临时密码')).toBeVisible();
	await expectSound(page, 'add-person-zh-phone');
	await page.goto('/admin/storage?view=activity');
	await expect(page.getByRole('list', { name: '记录' })).toContainText('已移到回收站');
	await expect(page.getByRole('list', { name: '记录' })).toContainText('已添加 · ');
	await expectSound(page, 'activity-zh-phone');
});
