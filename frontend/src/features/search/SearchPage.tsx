import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { QueryState } from '../../components/QueryState';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useSearchQuery } from '../../queries/search';
import page from '../../styles/page.module.css';
import { Artwork, EmptyState, List, ListRow, SearchField } from '../../ui';
import { PageSection } from '../../components/PageSection';
import { PlaylistRows } from '../playlists/PlaylistRows';
import { SongTable } from '../songs/SongTable';

export function SearchPage() {
	const { t } = useTranslation();
	const [params, setParams] = useSearchParams();
	const [input, setInput] = useState(params.get('q') ?? '');
	const q = useDebouncedValue(input.trim(), 250);
	const query = useSearchQuery(q);
	const found = query.data;

	useEffect(() => {
		setParams(q ? { q } : {}, { replace: true });
	}, [q, setParams]);

	return (
		<div className={page.page}>
			<div className={page.header}>
				<h1 className={page.title}>{t('search_title')}</h1>
			</div>
			<SearchField label={t('search_placeholder')} value={input} onValueChange={setInput} autoFocus />
			{q ? (
				<QueryState
					{...query}
					empty={!found?.tracks.length && !found?.artists.length && !found?.playlists.length}
					emptyState={<EmptyState message={t('search_empty', { q })} />}
					onRetry={() => void query.refetch()}
				>
					{({ tracks, artists, playlists }) => (
						<>
							{tracks.length > 0 ? (
								<PageSection title={t('songs_title')}>
									<SongTable songs={tracks} />
								</PageSection>
							) : null}
							{artists.length > 0 ? (
								<PageSection title={t('artists_title')}>
									<List label={t('artists_title')}>
										{artists.map((artist) => (
											<ListRow key={artist.id} start={<Artwork name={artist.name} size={40} />} title={artist.name} to={`/artists/${artist.id}`} />
										))}
									</List>
								</PageSection>
							) : null}
							{playlists.length > 0 ? (
								<PageSection title={t('playlists_title')}>
									<PlaylistRows playlists={playlists} />
								</PageSection>
							) : null}
						</>
					)}
				</QueryState>
			) : null}
		</div>
	);
}
