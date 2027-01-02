import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { api, parseApiResponse } from '../api/client';
import type { LibraryRole } from '../domain/permissions';
import { adminKeys } from './admin-keys';

type PersonDetail = InferResponseType<(typeof api.admin.users)[':id']['$get'], 200>;
type PeoplePage = InferResponseType<typeof api.admin.users.$get, 200>;

export type AdminPerson = PeoplePage['items'][number];
export type PersonChoice = Pick<AdminPerson, 'id' | 'username'>;

export type NewPerson = {
	username: string;
	password: string;
	initialMembership?: { tenantId: string; role: LibraryRole };
};

export type PersonChange = {
	id: string;
	username?: string;
	isAdmin?: boolean;
	isActive?: boolean;
};

const pageSize = '50';
const choiceCount = '20';

export function useAdminPeopleQuery(q: string) {
	return useInfiniteQuery({
		queryKey: adminKeys.people(q),
		queryFn: async ({ pageParam, signal }) =>
			parseApiResponse<PeoplePage>(
				await api.admin.users.$get({ query: { q: q || undefined, cursor: pageParam, limit: pageSize, includeInactive: 'true' } }, { init: { signal } })
			),
		placeholderData: keepPreviousData,
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (page) => page.nextCursor ?? undefined
	});
}

export function usePersonLibrariesQuery(id: string) {
	return useQuery({
		queryKey: adminKeys.personLibraries(id),
		queryFn: async ({ signal }) =>
			(await parseApiResponse<PersonDetail>(await api.admin.users[':id'].$get({ param: { id } }, { init: { signal } }))).memberships
	});
}

export async function searchPeople(q: string, signal: AbortSignal, outsideLibraryId?: string): Promise<readonly PersonChoice[]> {
	const response = await api.admin.users.$get(
		{ query: { q: q || undefined, limit: choiceCount, excludeTenantId: outsideLibraryId } },
		{ init: { signal } }
	);
	return (await parseApiResponse<PeoplePage>(response)).items;
}

function usePeopleMutation<Input>(send: (input: Input) => Promise<unknown>) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: send,
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: adminKeys.all });
		}
	});
}

export const useAddPersonMutation = () =>
	usePeopleMutation(async (json: NewPerson) => parseApiResponse(await api.admin.users.$post({ json })));

export const useChangePersonMutation = () =>
	usePeopleMutation(async ({ id, ...json }: PersonChange) => parseApiResponse(await api.admin.users[':id'].$patch({ param: { id }, json })));

export const useRemovePersonMutation = () =>
	usePeopleMutation(async (id: string) => parseApiResponse(await api.admin.users[':id'].$delete({ param: { id } })));

export const useResetPasswordMutation = () =>
	usePeopleMutation(async ({ id, newPassword }: { id: string; newPassword: string }) =>
		parseApiResponse(await api.admin.users[':id']['reset-password'].$post({ param: { id }, json: { newPassword } }))
	);
