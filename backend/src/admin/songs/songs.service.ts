import type { Db } from '../../db';
import { apiError } from '../../http/api-error';
import type { Id } from '../../shared/shared.type';
import { createActivityRepository } from '../../storage/activity.repository';
import { createObjectStore } from '../../storage/object-store';
import { anyOf, createSongPurge, type SongPurge } from '../../storage/song-purge';
import type { StorageEnv } from '../../storage/storage.type';
import type { AdminActor } from '../admin.type';
import { createSongsRepository, type SongsRepository } from './songs.repository';
import type {
	DeleteSongsInput,
	DeleteSongsResult,
	SongListQuery
} from './songs.type';

export type SongsService = {
	list(query: SongListQuery): Promise<Awaited<ReturnType<SongsRepository['list']>>>;
	getCover(trackId: Id<'track'>): Promise<R2ObjectBody>;
	deleteForGood(input: {
		actor: AdminActor;
		input: DeleteSongsInput;
	}): Promise<DeleteSongsResult>;
};

export type SongsServiceDependencies = {
	repository: SongsRepository;
	purge: SongPurge;
	r2: StorageEnv['R2'];
	now?: () => Date;
};

export function createSongsService(deps: SongsServiceDependencies): SongsService {
	const now = deps.now ?? (() => new Date());

	return {
		list: (query) => deps.repository.list(query),
		getCover: async (trackId) => {
			const key = await deps.repository.findCoverKey(trackId);
			const object = key ? await deps.r2.get(key) : null;
			if (!object) throw apiError(404, 'cover_not_found', 'Cover image not found.');
			return object;
		},
		deleteForGood: async ({ actor, input }) => {
			const timestamp = now();
			const { songs, freed } = await deps.purge({
				selection: anyOf(input.trackIds),
				limit: input.trackIds.length,
				actorId: actor.id,
				reason: null,
				now: timestamp
			});
			if (songs.length === 0) {
				throw apiError(404, 'track_not_found', 'Track not found.');
			}

			const freedKeys = new Set(freed.map(({ key }) => key));
			const audioKeys = [...new Set(songs.map(({ audioKey }) => audioKey))];
			await deps.repository.recordDeletions({
				actorId: actor.id,
				now: timestamp,
				entries: songs.map(({ id, tenantId, audioKey, sizeBytes }) => ({
					trackId: id,
					tenantId,
					audioR2Key: audioKey,
					sizeBytes,
					r2Deleted: freedKeys.has(audioKey)
				}))
			});

			return {
				deletedCount: songs.length,
				freedBytes: freed.reduce((sum, { sizeBytes }) => sum + sizeBytes, 0),
				r2KeysDeleted: freed.length,
				r2KeysRetained: audioKeys.filter((key) => !freedKeys.has(key)).length
			};
		}
	};
}

export function createSongsServiceForDb(db: Db, env: StorageEnv): SongsService {
	return createSongsService({
		repository: createSongsRepository(db),
		r2: env.R2,
		purge: createSongPurge({
			db,
			store: createObjectStore({ db, env }),
			activity: createActivityRepository(db)
		})
	});
}
