import type { Translate } from '../../i18n/translation';
import type { TrackSortField } from '../../queries/tracks';
import type { ColumnSort, ColumnSorting } from '../../ui';

export type SongSort = ColumnSort<TrackSortField>;
export type SongSorting = ColumnSorting<TrackSortField>;

type SongSortOption = { sortKey: TrackSortField; label: string; defaultDirection?: 'desc' };

export const defaultSort: SongSort = { field: 'createdAt', direction: 'desc' };

export const sortFields = ['title', 'artist', 'album', 'library', 'createdAt', 'durationMs'] as const satisfies readonly TrackSortField[];

export const sortOptions = (t: Translate): Record<TrackSortField, SongSortOption> => ({
	title: { sortKey: 'title', label: t('track_field_title') },
	artist: { sortKey: 'artist', label: t('song_artist') },
	album: { sortKey: 'album', label: t('track_field_album') },
	library: { sortKey: 'library', label: t('library_label') },
	createdAt: { sortKey: 'createdAt', label: t('song_added'), defaultDirection: 'desc' },
	durationMs: { sortKey: 'durationMs', label: t('song_duration') }
});
