import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, isApiError, parseApiResponse, type PlaylistDetailDto, type PlaylistTrackDto } from '../api/client';
import { playlistKeys } from './playlists';

export type PlaylistTarget = { id: string; name: string } | { newName: string };

async function resolvePlaylist(target: PlaylistTarget): Promise<{ id: string; name: string }> {
	if ('id' in target) return target;
	return api.playlists.$post({ json: { name: target.newName } }).then((response) => parseApiResponse<PlaylistDetailDto>(response));
}

async function addSong(playlistId: string, trackId: string): Promise<boolean> {
	const response = await api.playlists[':id'].tracks.$post({ param: { id: playlistId }, json: { trackId } });
	try {
		await parseApiResponse<PlaylistTrackDto>(response);
		return true;
	} catch (error) {
		if (isApiError(error) && error.code === 'track_already_in_playlist') return false;
		throw error;
	}
}

async function addSongs({ target, songIds }: { target: PlaylistTarget; songIds: readonly string[] }) {
	const playlist = await resolvePlaylist(target);
	let added = 0;
	for (const trackId of songIds) {
		if (await addSong(playlist.id, trackId)) added += 1;
	}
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
