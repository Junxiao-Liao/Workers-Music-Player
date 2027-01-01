import type { TrackDto } from '../../api/client';

export { addedDate } from './added-date';

export function artistNames({ artists }: Pick<TrackDto, 'artists'>): string {
	return artists.map((artist) => artist.name).join(', ');
}
