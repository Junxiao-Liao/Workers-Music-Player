import { loadArtistsByTrackIds } from '../artists/track-artists.repository';
import type { Db } from '../db';
import { apiError } from '../http/api-error';
import { createId } from '../shared/id';
import type { Id } from '../shared/shared.type';
import { createTracksRepository } from '../tracks/tracks.repository';
import type { TrackDto } from '../tracks/tracks.type';
import { createActivityRepository } from './activity.repository';
import { createObjectStore } from './object-store';
import { createSongCopiesRepository } from './song-copies.repository';
import { anyOf, createSongPurge } from './song-purge';
import type { ByteCount, DuplicateDto, Editor, Sha256Hex, StorageEnv, UploadSpaceDto } from './storage.type';

type CopyRequest = {
	originalSha256: Sha256Hex;
	tenantId: Id<'tenant'>;
	editor: Editor;
};

export type SongLabels = {
	title?: string | undefined;
	artistNames?: string[] | undefined;
	album?: string | null | undefined;
};

export type UploadsService = {
	space(sizeBytes: ByteCount): Promise<UploadSpaceDto>;
	duplicate(input: CopyRequest): Promise<DuplicateDto>;
	reuse(input: CopyRequest & { labels: SongLabels }): Promise<TrackDto>;
};

const noCopy = () => apiError(404, 'track_not_found', 'Song not found.');

export function createUploadsService(db: Db, env: StorageEnv): UploadsService {
	const store = createObjectStore({ db, env });
	const copies = createSongCopiesRepository(db);
	const songs = createTracksRepository(db);
	const activity = createActivityRepository(db);
	const purge = createSongPurge({ db, store, activity });

	return {
		space: async (sizeBytes) => ({ fits: await store.fits(sizeBytes) }),
		duplicate: async (request) => {
			const copy = await copies.findCopy(request);
			if (!copy) return { inLibrary: null, reusable: null };
			return copy.tenantId === request.tenantId
				? { inLibrary: { trackId: copy.id as Id<'track'>, title: copy.title }, reusable: null }
				: { inLibrary: null, reusable: { durationMs: copy.durationMs, sizeBytes: copy.sizeBytes } };
		},
		reuse: async ({ labels, ...request }) => {
			const copy = await copies.findCopy(request);
			if (!copy) throw noCopy();
			if (copy.tenantId === request.tenantId) throw apiError(409, 'already_in_library', 'Already in library.');
			const now = new Date();
			const id = createId<'track'>('trk_');
			const artistNames = labels.artistNames ?? ((await loadArtistsByTrackIds(db, [copy.id])).get(copy.id) ?? []).map(({ name }) => name);
			const song = await songs.createTrack({
				id,
				tenantId: request.tenantId,
				uploaderId: request.editor.id,
				title: labels.title ?? copy.title,
				artistNames,
				album: labels.album === undefined ? copy.album : labels.album,
				durationMs: copy.durationMs,
				contentType: copy.contentType,
				sizeBytes: copy.sizeBytes,
				audioHash: copy.audioHash,
				originalSha256: copy.originalSha256,
				audioR2Key: copy.audioR2Key,
				coverR2Key: copy.coverR2Key,
				now
			});
			if (!(await copies.exists(copy.id))) {
				await purge({ selection: anyOf([id]), limit: 1, actorId: request.editor.id, reason: 'source_deleted', now });
				throw noCopy();
			}
			await activity.record(
				[{ kind: 'upload', actorId: request.editor.id, tenantId: request.tenantId, trackId: id, title: song.title, sizeBytes: 0, reason: 'reused' }],
				now
			);
			return song;
		}
	};
}
