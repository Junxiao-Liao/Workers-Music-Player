import { useMemo, useRef, useState } from 'react';
import { AlphaIndex } from '../../components/navigation/AlphaIndex';
import { indexOfLetter, letterIndexThreshold, lettersOf } from '../../components/navigation/alpha-index';
import { HeaderSearch } from '../../components/navigation/HeaderSearch';
import { QueryState } from '../../components/QueryState';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useTranslation } from '../../i18n/useTranslation';
import { useArtistsQuery } from '../../queries/artists';
import { AddMusicButton } from '../upload/AddMusicButton';
import { HeaderTools } from '../songs/HeaderTools';
import { useLibraryIsEmpty } from '../songs/useLibraryIsEmpty';
import { Button, PageState } from '../../ui';
import { SearchGlyph } from '../../ui/icon/glyphs';
import { ArtistGrid } from './ArtistGrid';
import styles from './artists.module.css';

export function ArtistsPage() {
	const { t } = useTranslation();
	const libraryEmpty = useLibraryIsEmpty();
	const [filter, setFilter] = useState('');
	const q = useDebouncedValue(filter.trim());
	const query = useArtistsQuery(q);
	const artists = useMemo(() => query.data?.items ?? [], [query.data]);
	const letters = useMemo(() => lettersOf(artists), [artists]);
	const list = useRef<HTMLUListElement>(null);
	const jumpTo = (letter: string) => list.current?.children[indexOfLetter(artists, letter)]?.scrollIntoView({ block: 'start' });

	if (libraryEmpty) return <PageState message={t('songs_empty')} action={<AddMusicButton look="primary" />} />;

	return (
		<div className={styles.library}>
			<HeaderTools>
				<HeaderSearch label={t('artists_filter')} value={filter} onValueChange={setFilter} />
				<AddMusicButton look="tool" />
			</HeaderTools>
			<QueryState
				{...query}
				empty={artists.length === 0}
				failure="page"
				emptyState={<PageState mark={q ? SearchGlyph : 'sleeves'} message={t(q ? 'ui_no_matches' : 'artists_empty')} action={q ? <Button onClick={() => setFilter('')}>{t('ui_clear')}</Button> : null} />}
				onRetry={() => void query.refetch()}
			>
				{() => <ArtistGrid ref={list} artists={artists} />}
			</QueryState>
			{artists.length >= letterIndexThreshold ? <AlphaIndex letters={letters} onSelect={jumpTo} /> : null}
		</div>
	);
}
