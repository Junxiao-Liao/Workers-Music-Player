import type { Db } from '../db';
import { apiError } from '../http/api-error';
import type { Id } from '../shared/shared.type';
import { createActivityRepository } from './activity.repository';
import { createObjectStore } from './object-store';
import { createSongPurge, inTrash } from './song-purge';
import type { PageQuery } from './storage.cursor';
import type { ByteCount, Page, StorageEnv, TrashedSongDto } from './storage.type';
import { createTrashRepository } from './trash.repository';

export type TrashService = {
	list(query: PageQuery): Promise<Page<TrashedSongDto>>;
	restore(input: { actorId: Id<'user'>; trackId: Id<'track'>; tenantId?: Id<'tenant'> }): Promise<void>;
	deleteNow(input: { actorId: Id<'user'>; trackId: Id<'track'> }): Promise<{ freedBytes: ByteCount }>;
};

const songNotFound = () => apiError(404, 'track_not_found', 'Song not found in trash.');

export function createTrashService(db: Db, env: StorageEnv): TrashService {
	const trash = createTrashRepository(db);
	const activity = createActivityRepository(db);
	const purge = createSongPurge({ db, activity, store: createObjectStore({ db, env }) });

	return {
		list: trash.list,
		restore: async ({ actorId, trackId, tenantId }) => {
			const now = new Date();
			const song = await trash.restore({ trackId, tenantId, now });
			if (!song) {
				throw !tenantId && (await trash.contains(trackId))
					? apiError(409, 'library_deleted', 'The library of this song was deleted.')
					: songNotFound();
			}
			await activity.record(
				[{ kind: 'restore', actorId, tenantId: song.tenantId, trackId, title: song.title, sizeBytes: song.sizeBytes, reason: null }],
				now
			);
		},
		deleteNow: async ({ actorId, trackId }) => {
			const { songs, freed } = await purge({ selection: inTrash(trackId), limit: 1, actorId, reason: null, now: new Date() });
			if (songs.length === 0) throw songNotFound();
			return { freedBytes: freed.reduce((total, { sizeBytes }) => total + sizeBytes, 0) };
		}
	};
}
