import type { ListedArtistDto } from '../artists/artists.type';
import type { PlaylistDto } from '../playlists/playlists.type';
import type { TrackDto } from '../tracks/tracks.type';

export type SearchResultsDto = {
	tracks: TrackDto[];
	artists: ListedArtistDto[];
	playlists: PlaylistDto[];
};
