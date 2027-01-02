import { keepPreviousData, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { api, parseApiResponse } from '../api/client';
import type { LibraryRole } from '../domain/permissions';
import { adminKeys } from './admin-keys';
import { sessionKeys } from './session';
import { refreshSongViews } from './trackMutations';

type LibrariesPage = InferResponseType<typeof api.admin.tenants.$get, 200>;

export type AdminLibrary = LibrariesPage['items'][number];
export type LibraryChoice = Pick<AdminLibrary, 'id' | 'name'>;

export type NewLibrary = {
	name: string;
	ownerUserId: string;
	members: { userId: string; role: LibraryRole }[];
};

const pageSize = '50';
const choiceCount = '20';

export function useAdminLibrariesQuery(q: string) {
	return useInfiniteQuery({
		queryKey: adminKeys.libraries(q),
		queryFn: async ({ pageParam, signal }) =>
			parseApiResponse<LibrariesPage>(
				await api.admin.tenants.$get({ query: { q: q || undefined, cursor: pageParam, limit: pageSize } }, { init: { signal } })
			),
		placeholderData: keepPreviousData,
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (page) => page.nextCursor ?? undefined
	});
}

export async function searchLibraries(q: string, signal: AbortSignal): Promise<readonly LibraryChoice[]> {
	const response = await api.admin.tenants.$get({ query: { q: q || undefined, limit: choiceCount } }, { init: { signal } });
	return (await parseApiResponse<LibrariesPage>(response)).items;
}

function useLibraryMutation<Input>(send: (input: Input) => Promise<unknown>) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: send,
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: adminKeys.all });
			void queryClient.invalidateQueries({ queryKey: sessionKeys.session });
			refreshSongViews();
		}
	});
}

export const useCreateLibraryMutation = () =>
	useLibraryMutation(async (json: NewLibrary) => parseApiResponse(await api.admin.tenants.$post({ json })));

export const useRenameLibraryMutation = () =>
	useLibraryMutation(async ({ id, name }: LibraryChoice) =>
		parseApiResponse(await api.admin.tenants[':id'].$patch({ param: { id }, json: { name } }))
	);

export const useDeleteLibraryMutation = () =>
	useLibraryMutation(async (id: string) => parseApiResponse(await api.admin.tenants[':id'].$delete({ param: { id } })));
