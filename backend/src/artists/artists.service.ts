import type { Db } from '../db';
import { apiError } from '../http/api-error';
import type { Id } from '../shared/shared.type';
import type { Viewer } from '../tenants/library-scope';
import type { ArtistsQuery } from './artists.dto';
import { createArtistsRepository, type ArtistsRepository } from './artists.repository';
import type { ArtistAggregateDto, ArtistTrackListResult, ListArtistsResult } from './artists.type';

export type ArtistsService = {
	listArtists(input: { viewer: Viewer; query: ArtistsQuery }): Promise<ListArtistsResult>;
	getArtist(input: { viewer: Viewer; artistId: Id<'artist'> }): Promise<ArtistAggregateDto>;
	listArtistTracks(input: { viewer: Viewer; artistId: Id<'artist'> }): Promise<ArtistTrackListResult>;
};

export function createArtistsService(deps: { artistsRepository: ArtistsRepository }): ArtistsService {
	return {
		listArtists: (input) =>
			deps.artistsRepository.listArtists({
				viewer: input.viewer,
				q: input.query.q
			}),

		getArtist: async (input) => {
			const result = await deps.artistsRepository.findArtist({
				viewer: input.viewer,
				artistId: input.artistId
			});
			if (!result) throw apiError(404, 'artist_not_found', 'Artist not found.');
			return result;
		},

		listArtistTracks: async (input) => {
			const artist = await deps.artistsRepository.findArtist({
				viewer: input.viewer,
				artistId: input.artistId
			});
			if (!artist) throw apiError(404, 'artist_not_found', 'Artist not found.');
			return deps.artistsRepository.listArtistTracks({
				viewer: input.viewer,
				artistId: input.artistId
			});
		}
	};
}

export function createArtistsServiceForDb(db: Db): ArtistsService {
	return createArtistsService({ artistsRepository: createArtistsRepository(db) });
}
