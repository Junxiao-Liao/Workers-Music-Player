import { useMemo, useRef } from 'react';
import { isApiError } from '../../api/client';
import { HeaderSearch } from '../../components/navigation/HeaderSearch';
import { AlphaIndex } from '../../components/navigation/AlphaIndex';
import { indexOfLetter, letterIndexThreshold, lettersOf } from '../../components/navigation/alpha-index';
import { useTranslation } from '../../i18n/useTranslation';
import { Button, ErrorLine, PageError, PageState, SkeletonRows, useMediaQuery, type VirtualRowsHandle } from '../../ui';
import { SearchGlyph } from '../../ui/icon/glyphs';
import { AddMusicButton } from '../upload/AddMusicButton';
import { HeaderTools } from './HeaderTools';
import { SongTable } from './SongTable';
import { SongToolbar } from './SongToolbar';
import { useLibrarySongs } from './useLibrarySongs';
import { usePlayAll } from './useSongPlayback';
import { useSongView } from './useSongView';
import styles from './songs.module.css';

const stickyHeights = { shellHeader: 52, title: 60, tableHead: 36 };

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
	const stickyTop = (topBar ? stickyHeights.shellHeader : 0) + stickyHeights.title + (phone ? 0 : stickyHeights.tableHead);
	const empty = songs.length === 0;

	if (empty && complete && !q && !filter) return <PageState message={t('songs_empty')} action={<AddMusicButton look="primary" />} />;

	return (
		<div className={styles.songs}>
			<HeaderTools>
				<HeaderSearch label={t('songs_filter')} value={filter} onValueChange={setFilter} />
				<AddMusicButton look="tool" />
			</HeaderTools>
			{empty && !firstLoad ? null : <SongToolbar count={songs.length} counted={complete} sorting={sorting} onPlay={play} onShuffle={shuffle} />}
			{error && !empty ? <ErrorLine message={isApiError(error) ? t('songs_load_failed') : t('library_offline_cache')} onRetry={retry} /> : null}
			{error && empty ? <PageError message={t('state_error')} onRetry={retry} /> : null}
			{firstLoad ? <SkeletonRows count={12} /> : null}
			{empty && !firstLoad && !error ? (
				<PageState mark={SearchGlyph} message={t('ui_no_matches')} action={<Button onClick={() => setFilter('')}>{t('ui_clear')}</Button>} />
			) : null}
			{empty ? null : <SongTable ref={rows} added songs={songs} sorting={sorting} stickyTop={stickyTop} />}
			{lettered ? <AlphaIndex letters={letters} onSelect={(letter) => rows.current?.scrollToRow(indexOfLetter(songs, letter))} /> : null}
		</div>
	);
}
