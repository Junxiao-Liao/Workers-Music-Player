import { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { isApiError } from '../../api/client';
import { AlphaIndex } from '../../components/navigation/AlphaIndex';
import { indexOfLetter, letterIndexThreshold, lettersOf } from '../../components/navigation/alpha-index';
import { Button, EmptyState, ErrorLine, SkeletonRows, useMediaQuery, type VirtualRowsHandle } from '../../ui';
import { AddMusicLink } from './AddMusicLink';
import { SongTable } from './SongTable';
import { SongToolbar } from './SongToolbar';
import { useLibrarySongs } from './useLibrarySongs';
import { usePlayAll } from './useSongPlayback';
import { useSongView } from './useSongView';
import styles from './songs.module.css';

const stickyHeights = { shellHeader: 52, toolbar: 60, tableHead: 33 };

export function SongsPage() {
	const { t } = useTranslation();
	const rows = useRef<VirtualRowsHandle>(null);
	const topBar = useMediaQuery('(max-width: 899px)');
	const phone = useMediaQuery('(max-width: 639px)');
	const { filter, setFilter, q, sort, setSort } = useSongView();
	const { songs, firstLoad, complete, error, retry } = useLibrarySongs({ q, sort });
	const { play, shuffle } = usePlayAll(songs);
	const sorting = { sort, onSort: setSort };
	const letters = useMemo(() => lettersOf(songs), [songs]);
	const lettered = sort === 'title:asc' && songs.length >= letterIndexThreshold;
	const stickyTop = (topBar ? stickyHeights.shellHeader : 0) + stickyHeights.toolbar + (phone ? 0 : stickyHeights.tableHead);
	const empty = songs.length === 0;

	if (empty && !q && !filter && !firstLoad && !error) return <EmptyState message={t('songs_empty')} action={<AddMusicLink primary />} />;

	return (
		<div className={styles.songs}>
			<SongToolbar filter={filter} onFilter={setFilter} count={songs.length} counted={complete} sorting={sorting} onPlay={play} onShuffle={shuffle} />
			{error ? <ErrorLine message={isApiError(error) ? t('songs_load_failed') : t('library_offline_cache')} onRetry={retry} /> : null}
			{firstLoad ? <SkeletonRows count={12} /> : null}
			{empty && !firstLoad && !error ? (
				<EmptyState message={t('ui_no_matches')} action={<Button onClick={() => setFilter('')}>{t('ui_clear')}</Button>} />
			) : null}
			{empty ? null : <SongTable ref={rows} added songs={songs} sorting={sorting} stickyTop={stickyTop} />}
			{lettered ? <AlphaIndex letters={letters} onSelect={(letter) => rows.current?.scrollToRow(indexOfLetter(songs, letter))} /> : null}
		</div>
	);
}
