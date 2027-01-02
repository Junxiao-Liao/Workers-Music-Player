import type { Db } from '../db';
import type { Viewer } from '../tenants/library-scope';
import { createArtistsRepository } from '../artists/artists.repository';
import { createLibraryCatalog, type LibraryCatalog } from '../libraries/library-catalog.repository';
import { createTracksRepository, type TracksRepository } from '../tracks/tracks.repository';
import type { ArtistsRepository } from '../artists/artists.repository';
import type { SearchQuery } from './search.dto';
import type { SearchResultsDto } from './search.type';

export type SearchService = {
	search(input: { viewer: Viewer; query: SearchQuery }): Promise<SearchResultsDto>;
};

export function createSearchService(deps: {
	tracksRepository: TracksRepository;
	artistsRepository: ArtistsRepository;
	libraryCatalog: LibraryCatalog;
}): SearchService {
	return {
		search: async ({ viewer, query }) => {
			const [tracks, artists, libraries] = await Promise.all([
				deps.tracksRepository.listTracks({
					viewer,
					q: query.q,
					includePending: false,
					sort: 'title:asc',
					limit: query.limit
				}),
				deps.artistsRepository.listArtists({ viewer, q: query.q, limit: query.limit }),
				deps.libraryCatalog.list({ viewer, q: query.q, limit: query.limit })
			]);

			return {
				tracks: tracks.items,
				artists: artists.items,
				libraries
			};
		}
	};
}

export function createSearchServiceForDb(db: Db): SearchService {
	return createSearchService({
		tracksRepository: createTracksRepository(db),
		artistsRepository: createArtistsRepository(db),
		libraryCatalog: createLibraryCatalog(db)
	});
}
