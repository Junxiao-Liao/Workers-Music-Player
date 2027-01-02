import type { Db } from '../db';
import { apiError } from '../http/api-error';
import type { Id } from '../shared/shared.type';
import { createActivityRepository, type ActivityRepository } from '../storage/activity.repository';
import type { Editor } from '../storage/storage.type';
import type { AddedSongsDto } from './libraries.type';
import { createLibraryCatalog, libraryNotFound, type LibraryCatalog } from './library-catalog.repository';
import { createLibrarySongsRepository, type CopiedSong, type LibrarySongsRepository } from './library-songs.repository';
import { identitiesOf, withoutRepeats } from './song-identity';

export type AddSongsInput = {
	libraryId: Id<'tenant'>;
	editor: Editor;
	trackIds: readonly string[];
};

export type LibrarySongsService = {
	addSongs(input: AddSongsInput): Promise<AddedSongsDto>;
};

export type LibrarySongsServiceDependencies = {
	catalog: LibraryCatalog;
	songs: LibrarySongsRepository;
	activity: ActivityRepository;
	now?: () => Date;
};

export function createLibrarySongsService({ catalog, songs, activity, now = () => new Date() }: LibrarySongsServiceDependencies): LibrarySongsService {
	const findInOrder = async (viewer: Editor, trackIds: readonly string[]) => {
		const found = new Map((await songs.findSources({ viewer, trackIds })).map((song) => [song.id, song]));
		return trackIds.map((trackId) => {
			const song = found.get(trackId);
			if (!song) throw apiError(404, 'track_not_found', 'Track not found.');
			return song;
		});
	};

	const record = ({ libraryId, editor }: AddSongsInput, copied: readonly CopiedSong[], stamp: Date): Promise<void> =>
		activity
			.record(
				copied.map(({ id, title }) => ({
					kind: 'upload',
					actorId: editor.id,
					tenantId: libraryId,
					trackId: id as Id<'track'>,
					title,
					sizeBytes: 0,
					reason: 'reused'
				})),
				stamp
			)
			.catch((error) => console.error('Storage activity was not recorded', error));

	return {
		addSongs: async (input) => {
			const { libraryId, editor } = input;
			const library = await catalog.find({ viewer: editor, libraryId });
			if (!library) throw libraryNotFound();
			const trackIds = [...new Set(input.trackIds)];
			const sources = await findInOrder(editor, trackIds);
			const present = await songs.findPresent({ libraryId, identities: sources.flatMap(identitiesOf) });
			const missing = withoutRepeats(sources, present);
			const stamp = now();
			const copied =
				missing.length > 0
					? await songs.copy({ libraryId, uploaderId: editor.id, sourceIds: missing.map(({ id }) => id), now: stamp })
					: [];
			await record(input, copied, stamp);
			return { libraryId, libraryName: library.name, added: copied.length, alreadyPresent: trackIds.length - copied.length };
		}
	};
}

export const createLibrarySongsServiceForDb = (db: Db): LibrarySongsService =>
	createLibrarySongsService({
		catalog: createLibraryCatalog(db),
		songs: createLibrarySongsRepository(db),
		activity: createActivityRepository(db)
	});
