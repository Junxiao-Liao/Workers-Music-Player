import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { PageSection } from '../../components/PageSection';
import { QueryState } from '../../components/QueryState';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useLibraries } from '../../hooks/useLibraries';
import { useTranslation } from '../../i18n/useTranslation';
import { useSearchQuery } from '../../queries/search';
import { PageState, phoneQuery, SearchField, useMediaQuery } from '../../ui';
import { SearchGlyph } from '../../ui/icon/glyphs';
import { ArtistGrid } from '../artists/ArtistGrid';
import { LibraryCards } from '../libraries/LibraryCards';
import { SongTable } from '../songs/SongTable';
import { SearchStart } from './SearchStart';
import styles from './search.module.css';

export function SearchPage() {
	const { t } = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const [params, setParams] = useSearchParams();
	const { state } = useLocation();
	const written = params.get('q') ?? '';
	const [input, setInput] = useState(written);
	const q = useDebouncedValue(input.trim(), 250);
	const query = useSearchQuery(q);
	const found = query.data;
	const showLibrary = useLibraries().length > 1;

	useEffect(() => {
		if (q !== written) setParams(q ? { q } : {}, { replace: true, state });
	}, [q, written, setParams, state]);

	return (
		<div className={styles.page}>
			<ScreenHeader title={t('search_title')} />
			<div className={styles.field}>
				<SearchField label={t('search_placeholder')} value={input} onValueChange={setInput} autoFocus={!phone} />
			</div>
			{q ? (
				<QueryState
					{...query}
					empty={!found?.tracks.length && !found?.artists.length && !found?.libraries.length}
					failure="page"
					emptyState={<PageState mark={SearchGlyph} message={t('search_empty', { q })} />}
					onRetry={() => void query.refetch()}
				>
					{({ tracks, artists, libraries }) => (
						<div className={styles.results}>
							{tracks.length > 0 ? (
								<PageSection title={t('songs_title')}>
									<SongTable songs={tracks} showLibrary={showLibrary} />
								</PageSection>
							) : null}
							{artists.length > 0 ? (
								<PageSection title={t('artists_title')}>
									<ArtistGrid artists={artists} />
								</PageSection>
							) : null}
							{libraries.length > 0 ? (
								<PageSection title={t('nav_libraries')}>
									<LibraryCards libraries={libraries} />
								</PageSection>
							) : null}
						</div>
					)}
				</QueryState>
			) : (
				<SearchStart />
			)}
		</div>
	);
}
