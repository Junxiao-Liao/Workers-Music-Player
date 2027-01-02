import { expect, request as playwrightRequest, test, type APIRequestContext, type APIResponse } from '@playwright/test';
import { apiOrigin, apiUrl, createApiSession, e2ePassword, uploadTrack } from './helpers/api';
import { bodyOf, createAccount, createLibrary, signIn, uniqueName, type Library, type Role, type Session } from './helpers/libraries';

const roles = ['owner', 'member', 'viewer'] as const;

async function expectError(response: APIResponse, status: number, code: string) {
	const body = await bodyOf<{ error: { code: string; message: string } }>(response, status);
	expect(body.error.code).toBe(code);
	return body;
}

const readSession = async (api: APIRequestContext) => bodyOf<Session>(await api.get(apiUrl('/api/auth/session')), 200);
const byLibraryOrder = (left: Library, right: Library) =>
	left.name < right.name ? -1 : left.name > right.name ? 1 : left.id < right.id ? -1 : left.id > right.id ? 1 : 0;

const membersUrl = (library: Pick<Library, 'id'>, userId?: string) =>
	apiUrl(`/api/libraries/${library.id}/members${userId ? `/${userId}` : ''}`);

const peopleOf = (library: Pick<Library, 'id'>) => ({
	list: (api: APIRequestContext) => api.get(membersUrl(library)),
	add: (api: APIRequestContext, username: string, role: Role) => api.post(membersUrl(library), { data: { username, role } }),
	change: (api: APIRequestContext, userId: string, role: Role) => api.patch(membersUrl(library, userId), { data: { role } }),
	remove: (api: APIRequestContext, userId: string) => api.delete(membersUrl(library, userId))
});

const rolesOf = async (library: Pick<Library, 'id'>, api: APIRequestContext) => {
	const { items } = await bodyOf<{ items: { username: string; role: Role }[] }>(await peopleOf(library).list(api), 200);
	return Object.fromEntries(items.map((person) => [person.username, person.role]));
};

let admin: APIRequestContext;

test.beforeAll(async () => {
	admin = await createApiSession('admin');
});

test.afterAll(async () => {
	await admin.dispose();
});

test('an owner adds, changes and removes people by exact username', async () => {
	const owner = await createAccount(admin, 'owner');
	const friend = await createAccount(admin, 'friend');
	const library = await createLibrary(admin, owner);
	const { api } = await signIn(owner);

	const added = await bodyOf<Record<string, unknown>>(await peopleOf(library).add(api, friend.username.toUpperCase(), 'viewer'), 201);
	expect(added).toMatchObject({ userId: friend.id, username: friend.username, role: 'viewer' });
	expect(Object.keys(added).sort()).toEqual(['createdAt', 'role', 'userId', 'username']);
	await expectError(await peopleOf(library).add(api, friend.username, 'member'), 409, 'already_member');
	expect(await rolesOf(library, api)).toEqual({ [owner.username]: 'owner', [friend.username]: 'viewer' });

	expect(await bodyOf(await peopleOf(library).change(api, friend.id, 'member'), 200)).toMatchObject({ role: 'member' });
	expect((await peopleOf(library).remove(api, friend.id)).status()).toBe(204);
	expect(await rolesOf(library, api)).toEqual({ [owner.username]: 'owner' });
	await expectError(await peopleOf(library).remove(api, friend.id), 404, 'user_not_found');
	expect((await peopleOf(library).add(api, friend.username, 'viewer')).status()).toBe(201);
	await api.dispose();
});

test('only owners and admins reach the people of a library', async () => {
	const owner = await createAccount(admin, 'owner');
	const editor = await createAccount(admin, 'editor');
	const listener = await createAccount(admin, 'listener');
	const library = await createLibrary(admin, owner, [
		{ userId: editor.id, role: 'member' },
		{ userId: listener.id, role: 'viewer' }
	]);

	for (const account of [editor, listener]) {
		const { api } = await signIn(account);
		await expectError(await peopleOf(library).list(api), 403, 'insufficient_role');
		await expectError(await peopleOf(library).add(api, 'member', 'viewer'), 403, 'insufficient_role');
		await expectError(await peopleOf(library).change(api, account.id, 'owner'), 403, 'insufficient_role');
		await expectError(await peopleOf(library).remove(api, owner.id), 403, 'insufficient_role');
		await api.dispose();
	}

	const anonymous = await playwrightRequest.newContext({ baseURL: apiOrigin });
	await expectError(await peopleOf(library).list(anonymous), 401, 'unauthenticated');
	await anonymous.dispose();

	const { api: platformAdmin } = await signIn({ username: 'admin' });
	expect(await rolesOf(library, platformAdmin)).toEqual({
		[owner.username]: 'owner',
		[editor.username]: 'member',
		[listener.username]: 'viewer'
	});
	expect((await peopleOf(library).change(platformAdmin, listener.id, 'member')).status()).toBe(200);
	await platformAdmin.dispose();
});

test('owners cannot discover accounts', async () => {
	const owner = await createAccount(admin, 'owner');
	const inactive = await createAccount(admin, 'inactive');
	const stranger = await createAccount(admin, 'stranger');
	const deactivated = await admin.patch(apiUrl(`/api/admin/users/${inactive.id}`), { data: { isActive: false } });
	expect(deactivated.status(), await deactivated.text()).toBe(200);
	const library = await createLibrary(admin, owner);
	const { api } = await signIn(owner);

	const refusals = await Promise.all(
		[uniqueName('missing'), inactive.username, stranger.username.slice(0, -1), 'demo'].map(async (username) =>
			expectError(await peopleOf(library).add(api, username, 'viewer'), 404, 'user_not_found')
		)
	);
	expect(new Set(refusals.map((refusal) => JSON.stringify(refusal))).size).toBe(1);

	const outsiders = await Promise.all(
		[stranger.id, 'usr_missing'].flatMap((userId) => [
			peopleOf(library).change(api, userId, 'viewer'),
			peopleOf(library).remove(api, userId)
		])
	);
	for (const response of outsiders) await expectError(response, 404, 'user_not_found');
	await expectError(await api.get(apiUrl('/api/admin/users')), 403, 'admin_required');
	await api.dispose();
});

test('a library always keeps an owner', async () => {
	const first = await createAccount(admin, 'owner');
	const second = await createAccount(admin, 'owner');
	const library = await createLibrary(admin, first);
	const { api: firstApi } = await signIn(first);

	await expectError(await peopleOf(library).change(firstApi, first.id, 'viewer'), 422, 'cannot_remove_last_owner');
	await expectError(await peopleOf(library).remove(firstApi, first.id), 422, 'cannot_remove_last_owner');
	await expectError(
		await admin.delete(apiUrl(`/api/admin/tenants/${library.id}/members/${first.id}`)),
		422,
		'cannot_remove_last_owner'
	);
	const session = await readSession(firstApi);
	expect(session).not.toHaveProperty('activeTenantId');
	expect(session.tenants).toEqual([expect.objectContaining({ tenantId: library.id, tenantName: library.name, role: 'owner' })]);

	expect((await peopleOf(library).add(firstApi, second.username, 'owner')).status()).toBe(201);
	const { api: secondApi } = await signIn(second);
	const departures = await Promise.all([peopleOf(library).remove(firstApi, first.id), peopleOf(library).remove(secondApi, second.id)]);
	expect(departures.filter((response) => response.status() === 204)).toHaveLength(1);
	const { items } = await bodyOf<{ items: { role: Role }[] }>(
		await admin.get(apiUrl(`/api/admin/tenants/${library.id}/members`)),
		200
	);
	expect(items.map((person) => person.role)).toEqual(['owner']);
	await firstApi.dispose();
	await secondApi.dispose();
});

test('owning one library grants nothing in another', async () => {
	const owner = await createAccount(admin, 'owner');
	const neighbour = await createAccount(admin, 'neighbour');
	const listener = await createAccount(admin, 'listener');
	const own = await createLibrary(admin, owner);
	const other = await createLibrary(admin, neighbour, [
		{ userId: owner.id, role: 'viewer' },
		{ userId: listener.id, role: 'viewer' }
	]);
	const { api } = await signIn(owner);

	expect(await rolesOf(own, api)).toEqual({ [owner.username]: 'owner' });
	await expectError(await peopleOf(own).change(api, listener.id, 'owner'), 404, 'user_not_found');
	await expectError(await peopleOf(own).remove(api, neighbour.id), 404, 'user_not_found');

	expect(await rolesOf(own, api)).toEqual({ [owner.username]: 'owner' });
	const elsewhere = await createLibrary(admin, neighbour);
	await expectError(await api.get(apiUrl(`/api/libraries/${elsewhere.id}`)), 404, 'tenant_not_found');
	await expectError(await peopleOf(elsewhere).list(api), 403, 'tenant_forbidden');
	await expectError(await peopleOf(elsewhere).add(api, owner.username, 'owner'), 403, 'tenant_forbidden');
	await expectError(await peopleOf(other).list(api), 403, 'insufficient_role');
	await expectError(await peopleOf(other).change(api, owner.id, 'owner'), 403, 'insufficient_role');

	const { api: neighbourApi } = await signIn(neighbour);
	expect(await rolesOf(other, neighbourApi)).toEqual({
		[neighbour.username]: 'owner',
		[owner.username]: 'viewer',
		[listener.username]: 'viewer'
	});
	await api.dispose();
	await neighbourApi.dispose();
});

test('removing someone revokes access immediately without an active library', async () => {
	const owner = await createAccount(admin, 'owner');
	const guest = await createAccount(admin, 'guest');
	const shared = await createLibrary(admin, owner, [{ userId: guest.id, role: 'member' }]);
	const { api: ownerApi } = await signIn(owner);
	const { api: guestApi } = await signIn(guest);
	const track = await uploadTrack(ownerApi, { title: uniqueName('shared') }, shared.id);
	expect((await guestApi.get(apiUrl(`/api/tracks/${track.id}`))).status()).toBe(200);

	expect((await peopleOf(shared).remove(ownerApi, guest.id)).status()).toBe(204);
	await expectError(await guestApi.get(apiUrl(`/api/tracks/${track.id}`)), 404, 'track_not_found');
	await expectError(await guestApi.get(apiUrl(`/api/tracks/${track.id}/stream`)), 404, 'track_not_found');
	await expectError(await guestApi.get(apiUrl(`/api/libraries/${shared.id}`)), 404, 'tenant_not_found');
	const emptySession = await readSession(guestApi);
	expect(emptySession).not.toHaveProperty('activeTenantId');
	expect(emptySession.tenants).toEqual([]);
	expect([404, 405]).toContain((await guestApi.post(apiUrl('/api/auth/switch-tenant'), { data: { tenantId: shared.id } })).status());

	const refuge = await createLibrary(admin, owner, [{ userId: guest.id, role: 'viewer' }]);
	expect((await readSession(guestApi)).tenants).toEqual([expect.objectContaining({ tenantId: refuge.id, role: 'viewer' })]);
	await expectError(await guestApi.get(apiUrl(`/api/tracks/${track.id}`)), 404, 'track_not_found');
	await ownerApi.dispose();
	await guestApi.dispose();
});

test('sessions list every accessible library sorted by name without an active library', async () => {
	const owner = await createAccount(admin, 'owner');
	const first = await createLibrary(admin, owner);
	const guest = await createAccount(admin, 'guest', { tenantId: first.id, role: 'viewer' });
	const loner = await createAccount(admin, 'loner');

	const initial = await signIn(guest);
	expect(initial.session).not.toHaveProperty('activeTenantId');
	expect(initial.session.user).not.toHaveProperty('lastActiveTenantId');
	expect(initial.session.tenants).toEqual([expect.objectContaining({ tenantId: first.id, tenantName: first.name, role: 'viewer' })]);

	const second = await createLibrary(admin, owner, [{ userId: guest.id, role: 'member' }]);
	const returning = await signIn(guest);
	expect(returning.session.tenants.map((tenant) => tenant.tenantId)).toEqual([first, second].sort(byLibraryOrder).map((library) => library.id));

	const { api: ownerApi } = await signIn(owner);
	expect((await peopleOf(second).remove(ownerApi, guest.id)).status()).toBe(204);
	expect((await readSession(returning.api)).tenants.map((tenant) => tenant.tenantId)).toEqual([first.id]);
	const demoted = await signIn(guest);
	expect(demoted.session.tenants.map((tenant) => tenant.tenantId)).toEqual([first.id]);

	const alone = await signIn(loner);
	expect(alone.session).not.toHaveProperty('activeTenantId');
	expect(alone.session.tenants).toEqual([]);

	const demo = await bodyOf<Session>(await admin.post(apiUrl('/api/auth/demo-signin')), 200);
	expect(demo).not.toHaveProperty('activeTenantId');
	expect(demo.tenants).toEqual([expect.objectContaining({ tenantId: 'tnt_00000000-0000-7000-8000-000000000001', role: 'viewer' })]);

	const adminSession = await readSession(admin);
	expect(adminSession.tenants).toContainEqual(expect.objectContaining({ tenantId: first.id, tenantName: first.name, role: null }));
	expect(adminSession.tenants).toContainEqual(expect.objectContaining({ tenantId: second.id, tenantName: second.name, role: null }));
	await Promise.all([initial.api, returning.api, demoted.api, alone.api, ownerApi].map((api) => api.dispose()));
});

test('an admin creates a library with its people at once', async () => {
	const owner = await createAccount(admin, 'owner');
	const members = await Promise.all(roles.map(async (role) => ({ account: await createAccount(admin, role), role })));
	const library = await createLibrary(admin, owner, members.map(({ account, role }) => ({ userId: account.id, role })));
	const { api } = await signIn(owner);
	expect(await rolesOf(library, api)).toEqual({
		[owner.username]: 'owner',
		...Object.fromEntries(members.map(({ account, role }) => [account.username, role]))
	});

	const create = (name: string, people: { userId: string; role: Role }[] = []) =>
		admin.post(apiUrl('/api/admin/tenants'), { data: { name, ownerUserId: owner.id, members: people } });
	await expectError(await create(library.name), 409, 'tenant_name_conflict');
	const abandoned = uniqueName('library');
	await expectError(await create(abandoned, [{ userId: 'usr_missing', role: 'viewer' }]), 404, 'user_not_found');
	await expectError(await create(abandoned, [{ userId: owner.id, role: 'viewer' }]), 400, 'validation_failed');
	const { tenant } = await bodyOf<{ tenant: Library }>(await create(abandoned), 201);
	await expectError(
		await admin.patch(apiUrl(`/api/admin/tenants/${tenant.id}`), { data: { name: library.name } }),
		409,
		'tenant_name_conflict'
	);
	await api.dispose();
});

test('deleting two co-owners at once still leaves the library an owner', async () => {
	const owners = await Promise.all([createAccount(admin, 'owner'), createAccount(admin, 'owner')]);
	const library = await createLibrary(admin, owners[0], [{ userId: owners[1].id, role: 'owner' }]);
	const deletions = await Promise.all(owners.map(({ id }) => admin.delete(apiUrl(`/api/admin/users/${id}`))));
	expect(deletions.map((response) => response.status()).sort()).toEqual([204, 422]);
	const { items } = await bodyOf<{ items: { role: Role }[] }>(await admin.get(apiUrl(`/api/admin/tenants/${library.id}/members`)), 200);
	expect(items.map((person) => person.role)).toEqual(['owner']);
});
