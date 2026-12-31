import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, parseApiResponse, type PlaylistDetailDto } from '../api/client';
import { playlistKeys } from './playlists';

export type PlaylistTarget = { id: string; name: string } | { newName: string };

async function resolvePlaylist(target: PlaylistTarget): Promise<{ id: string; name: string }> {
	if ('id' in target) return target;
	return api.playlists.$post({ json: { name: target.newName } }).then((response) => parseApiResponse<PlaylistDetailDto>(response));
}

async function addSongs({ target, songIds }: { target: PlaylistTarget; songIds: readonly string[] }) {
	const playlist = await resolvePlaylist(target);
	const response = await api.playlists[':id'].songs.$post({ param: { id: playlist.id }, json: { trackIds: [...songIds] } });
	const { added } = await parseApiResponse<{ added: number }>(response);
	return { ...playlist, added };
}

export function useAddSongsToPlaylistMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: addSongs,
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: playlistKeys.all });
			void queryClient.invalidateQueries({ queryKey: ['home'] });
		}
	});
}
