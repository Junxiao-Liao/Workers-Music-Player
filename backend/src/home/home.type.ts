import type { RecentTrackDto } from '../playback/playback.type';
import type { LibraryListItemDto } from '../libraries/libraries.type';
import type { TrackDto } from '../tracks/tracks.type';

export type HomeDto = {
	continueListening: RecentTrackDto[];
	recentlyPlayed: RecentTrackDto[];
	recentlyAdded: TrackDto[];
	libraries: LibraryListItemDto[];
};
