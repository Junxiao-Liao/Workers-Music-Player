import { useMutation } from '@tanstack/react-query';
import { usePlayerStore } from '../stores/player/player-store';
import { api, inLibrary, parseApiResponse, type TrackDto } from '../api/client';
import type { SongDetails } from '../domain/song-details';
import { queryClient } from './query-client';
import { announceSongChange } from './song-changes';

export type CoverChange = { kind: 'same' } | { kind: 'none' } | { kind: 'new'; image: Blob };

type SongCorrection = {
	song: TrackDto;
	details: SongDetails;
	cover: CoverChange;
};

const songViews: readonly string[] = ['tracks', 'artists', 'home', 'search', 'playlists'];

export function refreshSongViews() {
	for (const key of songViews) void queryClient.invalidateQueries({ queryKey: [key] });
}

const sameNames = (song: TrackDto, names: readonly string[]) =>
	song.artists.length === names.length && song.artists.every(({ name }, index) => name === names[index]);

const labelsDiffer = (song: TrackDto, details: SongDetails) =>
	song.title !== details.title ||
	!sameNames(song, details.artistNames) ||
	song.album !== details.album ||
	song.trackNumber !== details.trackNumber ||
	song.year !== details.year ||
	song.genre !== details.genre;

const coverFile = (image: Blob) => new File([image], 'cover', { type: image.type });

type SongRef = Pick<TrackDto, 'id' | 'tenantId'>;

export async function putCover({ id, tenantId }: SongRef, image: Blob, signal?: AbortSignal): Promise<TrackDto> {
	return parseApiResponse<TrackDto>(
		await api.tracks[':id'].cover.$put({ param: { id }, form: { cover: coverFile(image) } }, inLibrary(tenantId, signal))
	);
}

async function deleteCover({ id, tenantId }: SongRef): Promise<TrackDto> {
	return parseApiResponse<TrackDto>(await api.tracks[':id'].cover.$delete({ param: { id } }, inLibrary(tenantId)));
}

async function saveCover(song: SongRef, cover: CoverChange): Promise<void> {
	if (cover.kind === 'new') await putCover(song, cover.image);
	if (cover.kind === 'none') await deleteCover(song);
}

async function saveLyrics({ id, tenantId }: SongRef, lyricsLrc: string | null): Promise<void> {
	const { lyrics } = api.tracks[':id'];
	await parseApiResponse<unknown>(await (lyricsLrc === null ? lyrics.$delete({ param: { id } }, inLibrary(tenantId)) : lyrics.$put({ param: { id }, json: { lyricsLrc } }, inLibrary(tenantId))));
}

async function saveLabels({ id, tenantId }: SongRef, { title, artistNames, album, trackNumber, year, genre }: SongDetails): Promise<void> {
	await parseApiResponse<TrackDto>(
		await api.tracks[':id'].$patch({ param: { id }, json: { title, artistNames: [...artistNames], album, trackNumber, year, genre } }, inLibrary(tenantId))
	);
}

const fetchSong = async ({ id, tenantId }: SongRef): Promise<TrackDto> =>
	parseApiResponse<TrackDto>(await api.tracks[':id'].$get({ param: { id } }, inLibrary(tenantId)));

async function saveSong({ song, details, cover }: SongCorrection): Promise<TrackDto> {
	await saveCover(song, cover);
	if (labelsDiffer(song, details)) await saveLabels(song, details);
	if (song.lyricsLrc !== details.lyrics) await saveLyrics(song, details.lyrics);
	return fetchSong(song);
}

function showSaved(song: TrackDto) {
	usePlayerStore.getState().amendTrack(song.id, song);
	announceSongChange({ kind: 'saved', song });
}

export async function changeSongLyrics(song: SongRef, lyricsLrc: string): Promise<void> {
	try {
		await saveLyrics(song, lyricsLrc);
		showSaved(await fetchSong(song));
	} finally {
		refreshSongViews();
	}
}

export function useSaveSongMutation() {
	return useMutation({
		mutationFn: saveSong,
		onSuccess: showSaved,
		onSettled: refreshSongViews
	});
}

type QueuePlace = { index: number; track: TrackDto };

const queuePlaces = (songId: string): QueuePlace[] =>
	usePlayerStore.getState().queue.flatMap(({ track }, index) => (track.id === songId ? [{ index, track }] : []));

export async function deleteSong({ id, tenantId }: SongRef): Promise<() => Promise<void>> {
	const places = queuePlaces(id);
	await api.tracks[':id'].$delete({ param: { id } }, inLibrary(tenantId)).then((response) => parseApiResponse<undefined>(response));
	usePlayerStore.getState().removeTracks([id]);
	announceSongChange({ kind: 'deleted', songId: id });
	refreshSongViews();
	return async () => {
		await api.tracks[':id'].restore.$post({ param: { id } }, inLibrary(tenantId)).then((response) => parseApiResponse<undefined>(response));
		for (const { track, index } of places) usePlayerStore.getState().insertTrack(track, Math.min(index, usePlayerStore.getState().queue.length));
		refreshSongViews();
	};
}
