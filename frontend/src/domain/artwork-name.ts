import type { TrackDto } from '../api/client';

export function artworkName({ album, title }: Pick<TrackDto, 'album' | 'title'>): string {
	return album || title;
}
