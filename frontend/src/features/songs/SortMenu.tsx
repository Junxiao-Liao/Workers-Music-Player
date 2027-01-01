import { useTranslation } from '../../i18n/useTranslation';
import { IconButton, Menu } from '../../ui';
import { SortGlyph } from '../../ui/icon/glyphs';
import { nextSort, sortDirection, type SongSortField } from './song-sort';
import type { SongSorting } from './SongTable';

const sortFields: readonly (readonly [SongSortField, string])[] = [
	['createdAt', 'settings_sort_recent'],
	['title', 'track_field_title'],
	['album', 'track_field_album'],
	['durationMs', 'song_duration']
];

export function SortMenu({ sorting }: { sorting: SongSorting }) {
	const { t } = useTranslation();
	return (
		<Menu
			trigger={<IconButton label={t('songs_sort')} icon={SortGlyph} />}
			groups={[
				sortFields.map(([field, labelKey]) => {
					const current = sortDirection(sorting.sort, field) !== null;
					return {
						label: t(labelKey),
						current,
						onSelect: () => {
							if (!current) sorting.onSort(nextSort(sorting.sort, field));
						}
					};
				})
			]}
		/>
	);
}
