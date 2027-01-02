import type { Db } from '../db';
import type { Viewer } from '../tenants/library-scope';
import { createPlaybackRepository, type PlaybackRepository } from '../playback/playback.repository';
import { createLibraryCatalog, type LibraryCatalog } from '../libraries/library-catalog.repository';
import { createTracksRepository, type TracksRepository } from '../tracks/tracks.repository';
import type { HomeQuery } from './home.dto';
import type { HomeDto } from './home.type';

export type HomeService = {
	getHome(input: { viewer: Viewer; query: HomeQuery }): Promise<HomeDto>;
};

export function createHomeService(deps: {
	playbackRepository: PlaybackRepository;
	tracksRepository: TracksRepository;
	libraryCatalog: LibraryCatalog;
}): HomeService {
	return {
		getHome: async ({ viewer, query }) => {
			const [continueListening, recentlyPlayed, recentlyAdded, libraries] = await Promise.all([
				deps.playbackRepository.listContinueListening({
					viewer,
					limit: query.limit
				}),
				deps.playbackRepository.listRecent({
					viewer,
					limit: query.limit
				}),
				deps.tracksRepository.listTracks({
					viewer,
					includePending: false,
					sort: 'createdAt:desc',
					limit: query.limit
				}),
				deps.libraryCatalog.list({ viewer, limit: query.limit })
			]);

			return {
				continueListening: continueListening.items,
				recentlyPlayed: recentlyPlayed.items,
				recentlyAdded: recentlyAdded.items,
				libraries
			};
		}
	};
}

export function createHomeServiceForDb(db: Db): HomeService {
	return createHomeService({
		playbackRepository: createPlaybackRepository(db),
		tracksRepository: createTracksRepository(db),
		libraryCatalog: createLibraryCatalog(db)
	});
}
