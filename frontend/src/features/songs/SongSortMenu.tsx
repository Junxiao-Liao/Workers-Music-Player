import { useTranslation } from '../../i18n/useTranslation';
import { ColumnSortMenu } from '../../ui';
import { sortFields, sortOptions, type SongSorting } from './song-sort';
import styles from './songs.module.css';

export function SongSortMenu({ sorting, showLibrary }: { sorting: SongSorting; showLibrary: boolean }) {
	const { t } = useTranslation();
	const options = sortOptions(t);
	const columns = sortFields.filter((field) => showLibrary || field !== 'library').map((field) => options[field]);
	return (
		<div className={styles.sort}>
			<ColumnSortMenu label={t('songs_sort')} columns={columns} sorting={sorting} />
		</div>
	);
}
