import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { api, parseApiResponse } from '../api/client';
import { usePlayerStore } from '../stores/player/player-store';
import { adminKeys } from './admin-keys';
import { sessionKeys } from './session';

export type StorageSummary = InferResponseType<typeof api.admin.storage.$get, 200>;
type ActivityPage = InferResponseType<typeof api.admin.storage.activity.$get, 200>;
type TrashPage = InferResponseType<typeof api.admin.storage.trash.$get, 200>;

export type LargeSong = StorageSummary['largestSongs'][number];
export type StorageActivity = ActivityPage['items'][number];
export type TrashedSong = TrashPage['items'][number];

const pageSize = '50';

export function useStorageQuery() {
	return useQuery({
		queryKey: adminKeys.storage,
		queryFn: async ({ signal }) => parseApiResponse<StorageSummary>(await api.admin.storage.$get({}, { init: { signal } })),
		staleTime: 0
	});
}

export function useStorageActivityQuery() {
	return useInfiniteQuery({
		queryKey: adminKeys.activity,
		queryFn: async ({ pageParam, signal }) =>
			parseApiResponse<ActivityPage>(await api.admin.storage.activity.$get({ query: { limit: pageSize, cursor: pageParam } }, { init: { signal } })),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (page) => page.nextCursor ?? undefined,
		staleTime: 0
	});
}

export function useTrashQuery() {
	return useInfiniteQuery({
		queryKey: adminKeys.trash,
		queryFn: async ({ pageParam, signal }) =>
			parseApiResponse<TrashPage>(await api.admin.storage.trash.$get({ query: { limit: pageSize, cursor: pageParam } }, { init: { signal } })),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (page) => page.nextCursor ?? undefined,
		staleTime: 0
	});
}

function useSongStorageMutation(send: (songId: string) => Promise<unknown>, { removes }: { removes: boolean }) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: send,
		onSuccess: (_result, songId) => {
			if (removes) usePlayerStore.getState().removeTracks([songId]);
			void queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== sessionKeys.session[0] });
		}
	});
}

export const useRestoreSongMutation = () =>
	useSongStorageMutation(async (id) => parseApiResponse(await api.admin.storage.trash[':id'].restore.$post({ param: { id } })), { removes: false });

export const useEmptySongMutation = () =>
	useSongStorageMutation(async (id) => parseApiResponse(await api.admin.storage.trash[':id'].$delete({ param: { id } })), { removes: true });

export const useDeleteSongForGoodMutation = () =>
	useSongStorageMutation(async (id) => parseApiResponse(await api.admin.tracks['bulk-delete'].$post({ json: { trackIds: [id] } })), { removes: true });
