import { useTranslation } from 'react-i18next';
import { usePlayerStore } from '../../stores/player/player-store';
import { Button, IconButton, Menu, phoneQuery, SearchField, useMediaQuery } from '../../ui';
import { PlayGlyph, ShuffleGlyph, SortGlyph } from '../../ui/icon/glyphs';
import type { SongSorting } from './SongTable';
import { nextSort, sortDirection, type SongSortField } from './song-sort';
import styles from './songs.module.css';

type SongToolbarProps = {
	filter: string;
	onFilter: (value: string) => void;
	count: number;
	counted: boolean;
	sorting: SongSorting;
	onPlay: () => void;
	onShuffle: () => void;
};

const sortFields: readonly (readonly [SongSortField, string])[] = [
	['createdAt', 'settings_sort_recent'],
	['title', 'track_field_title'],
	['album', 'track_field_album'],
	['durationMs', 'song_duration']
];

function SortMenu({ sorting }: { sorting: SongSorting }) {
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

export function SongToolbar({ filter, onFilter, count, counted, sorting, onPlay, onShuffle }: SongToolbarProps) {
	const { t } = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const empty = count === 0;
	const playVariant = usePlayerStore((state) => state.currentItemId === null) ? 'primary' : 'secondary';
	return (
		<div className={styles.toolbar}>
			{phone ? (
				<>
					<IconButton variant={playVariant} filled label={t('player_play')} icon={PlayGlyph} disabled={empty} onClick={onPlay} />
					<IconButton label={t('player_shuffle')} icon={ShuffleGlyph} disabled={empty} onClick={onShuffle} />
				</>
			) : (
				<>
					<Button variant={playVariant} iconFilled icon={PlayGlyph} disabled={empty} onClick={onPlay}>
						{t('player_play')}
					</Button>
					<Button icon={ShuffleGlyph} disabled={empty} onClick={onShuffle}>
						{t('player_shuffle')}
					</Button>
				</>
			)}
			<div className={styles.filter}>
				<SearchField label={t('songs_filter')} value={filter} onValueChange={onFilter} />
			</div>
			{phone ? <SortMenu sorting={sorting} /> : null}
			<span role="status" className={styles.count}>
				{counted ? t('songs_count', { count }) : null}
			</span>
		</div>
	);
}
