import { api, inLibrary, isApiError, parseApiResponse, type TrackDto } from '../api/client';
import type { SongDetails } from '../domain/song-details';
import { putCover } from './trackMutations';

export type SongCopy = { kind: 'none' } | { kind: 'here'; song: TrackDto } | { kind: 'elsewhere'; durationMs: number };

type DuplicateAnswer = {
	inLibrary: { trackId: string } | null;
	reusable: { durationMs: number | null } | null;
};

export type NewSong = {
	libraryId: string;
	originalSha256: string;
	details: SongDetails;
	durationMs: number;
	cover: Blob | null;
	audio: { file: File; sha256: string } | null;
};

const longestSongMs = 21_600_000;

type Request = { libraryId: string; signal: AbortSignal };

const fetchSong = async (id: string, { libraryId, signal }: Request) =>
	parseApiResponse<TrackDto>(await api.tracks[':id'].$get({ param: { id } }, inLibrary(libraryId, signal)));

export async function findCopy(originalSha256: string, request: Request): Promise<SongCopy> {
	const { inLibrary: present, reusable } = await parseApiResponse<DuplicateAnswer>(
		await api.uploads.duplicate.$get({ query: { originalSha256 } }, inLibrary(request.libraryId, request.signal))
	);
	if (present) return { kind: 'here', song: await fetchSong(present.trackId, request) };
	return reusable?.durationMs ? { kind: 'elsewhere', durationMs: reusable.durationMs } : { kind: 'none' };
}

export async function hasSpaceFor(sizeBytes: number, { libraryId, signal }: Request): Promise<boolean> {
	const { fits } = await parseApiResponse<{ fits: boolean }>(
		await api.uploads.space.$get({ query: { sizeBytes: String(sizeBytes) } }, inLibrary(libraryId, signal))
	);
	return fits;
}

const labelsOf = ({ title, artistNames, album }: SongDetails) => ({
	title,
	artistNames: [...artistNames],
	album
});

async function createSong({ libraryId, originalSha256, details, audio }: NewSong, signal: AbortSignal): Promise<TrackDto> {
	const labels = labelsOf(details);
	if (!audio) {
		return parseApiResponse<TrackDto>(await api.uploads.reuse.$post({ json: { ...labels, originalSha256 } }, inLibrary(libraryId, signal)));
	}
	const { file, sha256 } = audio;
	const { album, ...named } = labels;
	const query = { ...named, ...(album ? { album } : {}), originalSha256, sha256 };
	const { headers, init } = inLibrary(libraryId, signal);
	return parseApiResponse<TrackDto>(
		await api.uploads.song.$post({ query }, { headers: { ...headers, 'Content-Type': file.type }, init: { ...init, body: file } })
	);
}

export async function addSong(song: NewSong, signal: AbortSignal): Promise<TrackDto> {
	const { libraryId, details, cover, durationMs } = song;
	const created = await createSong(song, signal);
	const { id, coverUrl } = created;
	if (cover && !coverUrl) await putCover(created, cover, signal);
	const { lyrics, trackNumber, genre, year } = details;
	return parseApiResponse<TrackDto>(
		await api.tracks[':id'].finalize.$post(
			{
				param: { id },
				json: {
					durationMs: Math.min(longestSongMs, Math.max(1, Math.round(durationMs))),
					...(lyrics ? { lyricsLrc: lyrics } : {}),
					...(trackNumber ? { trackNumber } : {}),
					...(genre ? { genre } : {}),
					...(year ? { year } : {})
				}
			},
			inLibrary(libraryId, signal)
		)
	);
}

export const hasNoCopy = (error: unknown): boolean => isApiError(error) && error.code === 'track_not_found';
export const isAlreadyHere = (error: unknown): boolean => isApiError(error) && error.code === 'already_in_library';
