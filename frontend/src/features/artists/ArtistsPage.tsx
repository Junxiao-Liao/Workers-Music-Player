import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { AlphaIndex } from '../../components/navigation/AlphaIndex';
import { indexOfLetter, letterIndexThreshold, lettersOf } from '../../components/navigation/alpha-index';
import { QueryState } from '../../components/QueryState';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useArtistsQuery } from '../../queries/artists';
import { AddMusicLink } from '../songs/AddMusicLink';
import { useLibraryIsEmpty } from '../songs/useLibraryIsEmpty';
import { Artwork, EmptyState, SearchField } from '../../ui';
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

	if (libraryEmpty) return <EmptyState message={t('songs_empty')} action={<AddMusicLink primary />} />;

	return (
		<>
			<div className={styles.toolbar}>
				<div className={styles.filter}>
					<SearchField label={t('artists_filter')} value={filter} onValueChange={setFilter} />
				</div>
			</div>
			<QueryState
				{...query}
				empty={artists.length === 0}
				emptyState={<EmptyState message={t(q ? 'ui_no_matches' : 'artists_empty')} />}
				onRetry={() => void query.refetch()}
			>
				{() => (
					<ul ref={list} aria-label={t('artists_title')} className={styles.artists}>
						{artists.map((artist) => (
							<li key={artist.id} className={styles.item}>
								<Link to={`/artists/${artist.id}`} className={styles.artist}>
									<Artwork name={artist.name} size={40} />
									<span className={styles.name}>{artist.name}</span>
								</Link>
							</li>
						))}
					</ul>
				)}
			</QueryState>
			{artists.length >= letterIndexThreshold ? <AlphaIndex letters={letters} onSelect={jumpTo} /> : null}
		</>
	);
}
