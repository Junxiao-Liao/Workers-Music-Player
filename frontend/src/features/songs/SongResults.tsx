import { useMemo, useRef } from 'react';
import { isApiError } from '../../api/client';
import { AlphaIndex } from '../../components/navigation/AlphaIndex';
import { indexOfLetter, letterIndexThreshold, lettersOf } from '../../components/navigation/alpha-index';
import { useTranslation } from '../../i18n/useTranslation';
import { Button, ErrorLine, PageError, PageState, phoneQuery, SkeletonRows, useMediaQuery, type VirtualRowsHandle } from '../../ui';
import { SearchGlyph } from '../../ui/icon/glyphs';
import { SongTable } from './SongTable';
import type { SongSorting } from './song-sort';
import type { LibrarySongs } from './useLibrarySongs';

const stickyHeights = { shellHeader: 52, tableHead: 36 };

type SongResultsProps = {
	results: LibrarySongs;
	sorting: SongSorting;
	showLibrary: boolean;
	titleHeight: number;
	onClearFilter: () => void;
};

export function SongResults({ results, sorting, showLibrary, titleHeight, onClearFilter }: SongResultsProps) {
	const { t } = useTranslation();
	const rows = useRef<VirtualRowsHandle>(null);
	const topBar = useMediaQuery('(max-width: 899px)');
	const phone = useMediaQuery(phoneQuery);
	const { songs, firstLoad, error, retry } = results;
	const letters = useMemo(() => lettersOf(songs), [songs]);
	const { field, direction } = sorting.sort;
	const lettered = field === 'title' && direction === 'asc' && songs.length >= letterIndexThreshold;
	const stickyTop = (topBar ? stickyHeights.shellHeader : 0) + titleHeight + (phone ? 0 : stickyHeights.tableHead);

	if (firstLoad) return <SkeletonRows count={12} />;
	if (songs.length === 0) {
		return error ? (
			<PageError message={t('state_error')} onRetry={retry} />
		) : (
			<PageState mark={SearchGlyph} message={t('ui_no_matches')} action={<Button onClick={onClearFilter}>{t('ui_clear')}</Button>} />
		);
	}
	return (
		<>
			{error ? <ErrorLine message={isApiError(error) ? t('songs_load_failed') : t('library_offline_cache')} onRetry={retry} /> : null}
			<SongTable ref={rows} added songs={songs} sorting={sorting} showLibrary={showLibrary} stickyTop={stickyTop} />
			{lettered ? <AlphaIndex letters={letters} onSelect={(letter) => rows.current?.scrollToRow(indexOfLetter(songs, letter))} /> : null}
		</>
	);
}
