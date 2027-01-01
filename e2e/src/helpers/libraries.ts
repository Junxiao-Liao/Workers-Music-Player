import { expect, request as playwrightRequest, type APIRequestContext, type APIResponse } from '@playwright/test';
import { apiOrigin, apiUrl, e2ePassword } from './api';

export type Role = 'owner' | 'member' | 'viewer';
export type Account = { id: string; username: string };
export type Library = { id: string; name: string };
export type Session = { activeTenantId: string | null; tenants: { tenantId: string; role: Role }[] };

export const uniqueName = (label: string) => `${label}-${crypto.randomUUID().slice(0, 8)}`;

export async function bodyOf<T>(response: APIResponse, status: number): Promise<T> {
	expect(response.status(), await response.text()).toBe(status);
	return await response.json() as T;
}

export async function createAccount(admin: APIRequestContext, label: string, initialMembership?: { tenantId: string; role: Role }) {
	return bodyOf<Account>(
		await admin.post(apiUrl('/api/admin/users'), {
			data: { username: uniqueName(label), password: e2ePassword, ...(initialMembership ? { initialMembership } : {}) }
		}),
		201
	);
}

export async function createLibrary(admin: APIRequestContext, owner: Account, members: { userId: string; role: Role }[] = []) {
	const { tenant } = await bodyOf<{ tenant: Library }>(
		await admin.post(apiUrl('/api/admin/tenants'), {
			data: { name: uniqueName('library'), ownerUserId: owner.id, members }
		}),
		201
	);
	return tenant;
}

export async function signIn({ username }: { username: string }) {
	const anonymous = await playwrightRequest.newContext({ baseURL: apiOrigin });
	const response = await anonymous.post(apiUrl('/api/auth/signin'), { data: { username, password: e2ePassword } });
	const session = await bodyOf<Session>(response, 200);
	const token = /session=([^;]+)/.exec(response.headers()['set-cookie'] ?? '')?.[1] ?? '';
	await anonymous.dispose();
	const api = await playwrightRequest.newContext({ baseURL: apiOrigin, extraHTTPHeaders: { Cookie: `session=${token}` } });
	return { api, session, token };
}
