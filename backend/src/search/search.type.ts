import type { ListedArtistDto } from '../artists/artists.type';
import type { LibraryListItemDto } from '../libraries/libraries.type';
import type { TrackDto } from '../tracks/tracks.type';

export type SearchResultsDto = {
	tracks: TrackDto[];
	artists: ListedArtistDto[];
	libraries: LibraryListItemDto[];
};
