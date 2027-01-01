import type { TrackSort } from '../../queries/tracks';
import type { SortDirection } from '../../ui';

export type SongSortField = 'title' | 'album' | 'createdAt' | 'durationMs';

export const defaultSort: TrackSort = 'createdAt:desc';

const firstSort: Record<SongSortField, TrackSort> = {
	title: 'title:asc',
	album: 'album:asc',
	createdAt: 'createdAt:desc',
	durationMs: 'durationMs:asc'
};

const reversed: Record<SortDirection, SortDirection> = { asc: 'desc', desc: 'asc' };

export function sortDirection(sort: TrackSort, field: SongSortField): SortDirection | null {
	const [current, direction] = sort.split(':') as [SongSortField, SortDirection];
	return current === field ? direction : null;
}

export function nextSort(sort: TrackSort, field: SongSortField): TrackSort {
	const direction = sortDirection(sort, field);
	return direction ? `${field}:${reversed[direction]}` : firstSort[field];
}

export function parseSort(value: string | null | undefined): TrackSort | null {
	const [field, direction] = value?.split(':') ?? [];
	const known = field !== undefined && field in firstSort && (direction === 'asc' || direction === 'desc');
	return known ? (value as TrackSort) : null;
}
