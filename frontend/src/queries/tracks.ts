import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api, parseApiResponse, type TrackDto, type TrackListPage } from '../api/client';
import { useSessionQuery } from './session';

export type TrackSortField = 'createdAt' | 'title' | 'artist' | 'album' | 'library' | 'durationMs';
export type TrackSort = `${TrackSortField}:${'asc' | 'desc'}`;

type TrackListKey = { q: string; sort: TrackSort; limit: number };

type TrackListInput = {
	libraryId?: string | undefined;
	q: string;
	sort: TrackSort;
	limit?: number;
	persistent?: boolean;
};

export const trackKeys = {
	all: ['tracks'] as const,
	list: (scope: string, key: TrackListKey) => ['tracks', 'list', scope, key] as const,
	detail: (trackId: string) => ['tracks', 'detail', trackId] as const
};

export function useTracksInfiniteQuery({ libraryId, q, sort, limit = 100, persistent = false }: TrackListInput) {
	const session = useSessionQuery();
	const scope = libraryId ?? 'all';
	return useInfiniteQuery({
		queryKey: trackKeys.list(scope, { q, sort, limit }),
		queryFn: async ({ pageParam }) =>
			parseApiResponse<TrackListPage>(
				await api.tracks.$get({
					query: { libraryId, q: q || undefined, sort, limit: String(limit), cursor: pageParam }
				})
			),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
		enabled: session.data !== undefined,
		placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[2] === scope ? previous : undefined),
		staleTime: persistent ? 0 : 20_000,
		networkMode: 'offlineFirst',
		meta: persistent ? { persist: 'library' } : undefined
	});
}

export function useTrackQuery(trackId: string) {
	const session = useSessionQuery();
	return useQuery({
		queryKey: trackKeys.detail(trackId),
		queryFn: async () => parseApiResponse<TrackDto>(await api.tracks[':id'].$get({ param: { id: trackId } })),
		enabled: session.data !== undefined
	});
}
