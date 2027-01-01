import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { PageSection } from '../../components/PageSection';
import { QueryState } from '../../components/QueryState';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useTranslation } from '../../i18n/useTranslation';
import { useSearchQuery } from '../../queries/search';
import { PageState, phoneQuery, SearchField, useMediaQuery } from '../../ui';
import { SearchGlyph } from '../../ui/icon/glyphs';
import { ArtistGrid } from '../artists/ArtistGrid';
import { PlaylistCards } from '../playlists/PlaylistCards';
import { SongTable } from '../songs/SongTable';
import { SearchStart } from './SearchStart';
import styles from './search.module.css';

export function SearchPage() {
	const { t } = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const [params, setParams] = useSearchParams();
	const [input, setInput] = useState(params.get('q') ?? '');
	const q = useDebouncedValue(input.trim(), 250);
	const query = useSearchQuery(q);
	const found = query.data;

	useEffect(() => {
		setParams(q ? { q } : {}, { replace: true });
	}, [q, setParams]);

	return (
		<div className={styles.page}>
			<ScreenHeader title={t('search_title')} />
			<div className={styles.field}>
				<SearchField label={t('search_placeholder')} value={input} onValueChange={setInput} autoFocus={!phone} />
			</div>
			{q ? (
				<QueryState
					{...query}
					empty={!found?.tracks.length && !found?.artists.length && !found?.playlists.length}
					failure="page"
					emptyState={<PageState mark={SearchGlyph} message={t('search_empty', { q })} />}
					onRetry={() => void query.refetch()}
				>
					{({ tracks, artists, playlists }) => (
						<div className={styles.results}>
							{tracks.length > 0 ? (
								<PageSection title={t('songs_title')}>
									<SongTable songs={tracks} />
								</PageSection>
							) : null}
							{artists.length > 0 ? (
								<PageSection title={t('artists_title')}>
									<ArtistGrid artists={artists} />
								</PageSection>
							) : null}
							{playlists.length > 0 ? (
								<PageSection title={t('playlists_title')}>
									<PlaylistCards playlists={playlists} />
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
