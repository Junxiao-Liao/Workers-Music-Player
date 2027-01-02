import { useParams } from 'react-router';
import { BackButton } from '../../components/navigation/BackButton';
import { CollectionHeader } from '../../components/navigation/CollectionHeader';
import { DetailSkeleton } from '../../components/DetailSkeleton';
import { isMissing, NotFoundState } from '../../components/NotFoundState';
import { formatDuration } from '../../components/player/format';
import { QueryState } from '../../components/QueryState';
import { useLibraries } from '../../hooks/useLibraries';
import { useTranslation } from '../../i18n/useTranslation';
import { useArtistQuery, useArtistTracksQuery } from '../../queries/artists';
import { Button, Numeric, phoneQuery, useMediaQuery } from '../../ui';
import { PlayGlyph, ShuffleGlyph } from '../../ui/icon/glyphs';
import { SongTable } from '../songs/SongTable';
import { usePlayAll } from '../songs/useSongPlayback';
import { CoverMosaic } from './CoverMosaic';
import styles from './artists.module.css';

export function ArtistDetailPage() {
	const { t } = useTranslation();
	const { artistId = '' } = useParams();
	const phone = useMediaQuery(phoneQuery);
	const artist = useArtistQuery(artistId);
	const songsQuery = useArtistTracksQuery(artistId);
	const songs = songsQuery.data?.items ?? [];
	const showLibrary = useLibraries().length > 1;
	const { play, shuffle } = usePlayAll(songs);

	if (isMissing(artist)) return <NotFoundState message={t('artist_not_found')} to="/artists" label={t('artists_title')} />;

	return (
		<div className={styles.detail}>
			<BackButton fallback="/artists" label={t('artists_title')} />
			<QueryState {...artist} loading={<DetailSkeleton artwork={phone ? 120 : 184} />} failure="page" onRetry={() => void artist.refetch()}>
				{(detail) => (
					<CollectionHeader
						cover={<CoverMosaic name={detail.name} songs={songsQuery.isPending ? null : songs} />}
						title={detail.name}
						facts={
							<>
								<span>{t('songs_count', { count: detail.trackCount })}</span>
								<Numeric>{formatDuration(detail.totalDurationMs)}</Numeric>
							</>
						}
						actions={
							<>
								<Button variant="primary" icon={PlayGlyph} disabled={songs.length === 0} onClick={play}>
									{t('player_play')}
								</Button>
								<Button icon={ShuffleGlyph} disabled={songs.length === 0} onClick={shuffle}>
									{t('player_shuffle')}
								</Button>
							</>
						}
					/>
				)}
			</QueryState>
			{artist.isError && !artist.data ? null : (
				<QueryState {...songsQuery} empty={songs.length === 0} onRetry={() => void songsQuery.refetch()}>
					{() => <SongTable songs={songs} showLibrary={showLibrary} {...(artist.data && { artist: artist.data })} />}
				</QueryState>
			)}
		</div>
	);
}
