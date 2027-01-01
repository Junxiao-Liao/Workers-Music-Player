import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, parseApiResponse, type PlaylistDetailDto, type PlaylistListResult, type PlaylistTrackDto, type PlaylistTracksResult } from '../api/client';

export const playlistKeys = {
	all: ['playlists'] as const,
	list: (q: string) => ['playlists', q] as const,
	detail: (id: string) => ['playlists', id] as const,
	tracks: (id: string) => ['playlists', id, 'tracks'] as const
};

export function usePlaylistsQuery(q: string) {
	return useQuery({
		queryKey: playlistKeys.list(q),
		queryFn: () => api.playlists.$get({ query: { q: q || undefined } }).then((response) => parseApiResponse<PlaylistListResult>(response))
	});
}

export function usePlaylistQuery(id: string) {
	return useQuery({
		queryKey: playlistKeys.detail(id),
		queryFn: () => api.playlists[':id'].$get({ param: { id } }).then((response) => parseApiResponse<PlaylistDetailDto>(response))
	});
}

export function usePlaylistTracksQuery(id: string) {
	return useQuery({
		queryKey: playlistKeys.tracks(id),
		queryFn: () =>
			api.playlists[':id'].tracks
				.$get({ param: { id }, query: { limit: '200' } })
				.then((response) => parseApiResponse<PlaylistTracksResult>(response))
	});
}

function usePlaylistInvalidation() {
	const queryClient = useQueryClient();
	return () => queryClient.invalidateQueries({ queryKey: playlistKeys.all });
}

export function useCreatePlaylistMutation() {
	const invalidate = usePlaylistInvalidation();
	return useMutation({
		mutationFn: (input: { name: string; description?: string | null }) =>
			api.playlists.$post({ json: input }).then((response) => parseApiResponse<PlaylistDetailDto>(response)),
		onSuccess: invalidate
	});
}

export function useUpdatePlaylistMutation(id: string) {
	const invalidate = usePlaylistInvalidation();
	return useMutation({
		mutationFn: (input: { name?: string; description?: string | null }) =>
			api.playlists[':id'].$patch({ param: { id }, json: input }).then((response) => parseApiResponse<PlaylistDetailDto>(response)),
		onSuccess: invalidate
	});
}

export function useDeletePlaylistMutation(id: string) {
	const invalidate = usePlaylistInvalidation();
	return useMutation({
		mutationFn: () => api.playlists[':id'].$delete({ param: { id } }).then((response) => parseApiResponse<undefined>(response)),
		onSuccess: invalidate
	});
}

const playlistChangeKey = ['playlist-songs'] as const;

function moved<Item>(items: readonly Item[], from: number, to: number): Item[] {
	const item = items[from];
	if (item === undefined) return [...items];
	const others = items.filter((_, index) => index !== from);
	return [...others.slice(0, to), item, ...others.slice(to)];
}

type SongPosition = { trackId: string; position: number };

export function usePlaylistOrder(id: string) {
	const queryClient = useQueryClient();
	const songs = api.playlists[':id'].tracks;
	const song = songs[':trackId'];
	const change = (edit: (items: PlaylistTrackDto[]) => PlaylistTrackDto[]) => {
		void queryClient.cancelQueries({ queryKey: playlistKeys.tracks(id) });
		queryClient.setQueryData<PlaylistTracksResult>(playlistKeys.tracks(id), (current) => current && { ...current, items: edit(current.items) });
	};
	const shared = {
		mutationKey: playlistChangeKey,
		scope: { id: `playlist-${id}` },
		onSettled: () => {
			if (queryClient.isMutating({ mutationKey: playlistChangeKey }) === 1) void queryClient.invalidateQueries({ queryKey: playlistKeys.all });
		}
	};
	const move = useMutation({
		...shared,
		mutationFn: async ({ trackId, position }: SongPosition) =>
			parseApiResponse<PlaylistTrackDto>(await song.$patch({ param: { id, trackId }, json: { position } }))
	});
	const remove = useMutation({
		...shared,
		mutationFn: async (trackId: string) => parseApiResponse<undefined>(await song.$delete({ param: { id, trackId } }))
	});
	const restore = useMutation({
		...shared,
		mutationFn: async ({ trackId, position }: SongPosition) =>
			parseApiResponse<PlaylistTrackDto>(await songs.$post({ param: { id }, json: { trackId, position } }))
	});
	return {
		move: async (from: number, to: number) => {
			const trackId = queryClient.getQueryData<PlaylistTracksResult>(playlistKeys.tracks(id))?.items[from]?.trackId;
			if (trackId === undefined) return;
			change((items) => moved(items, from, to));
			await move.mutateAsync({ trackId, position: to + 1 });
		},
		remove: (trackId: string) => {
			change((items) => items.filter((item) => item.trackId !== trackId));
			return remove.mutateAsync(trackId);
		},
		restore: (trackId: string, index: number) => restore.mutateAsync({ trackId, position: index + 1 })
	};
}
