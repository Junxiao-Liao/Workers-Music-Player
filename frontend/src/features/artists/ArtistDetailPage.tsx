import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BackButton } from '../../components/navigation/BackButton';
import { formatDuration } from '../../components/player/format';
import { isMissing, NotFoundState } from '../../components/NotFoundState';
import { QueryState } from '../../components/QueryState';
import { useArtistQuery, useArtistTracksQuery } from '../../queries/artists';
import page from '../../styles/page.module.css';
import { Artwork, Button, Numeric } from '../../ui';
import { PlayGlyph, ShuffleGlyph } from '../../ui/icon/glyphs';
import { SongTable } from '../songs/SongTable';
import { usePlayAll } from '../songs/useSongPlayback';
import styles from './artists.module.css';

export function ArtistDetailPage() {
	const { t } = useTranslation();
	const { artistId = '' } = useParams();
	const artist = useArtistQuery(artistId);
	const songsQuery = useArtistTracksQuery(artistId);
	const songs = songsQuery.data?.items ?? [];
	const { play, shuffle } = usePlayAll(songs);

	if (isMissing(artist)) return <NotFoundState message={t('artist_not_found')} to="/artists" label={t('artists_title')} />;

	return (
		<div className={page.page}>
			<BackButton fallback="/artists" label={t('artists_title')} />
			<QueryState {...artist} onRetry={() => void artist.refetch()}>
				{(detail) => (
					<div className={styles.profile}>
						<Artwork name={detail.name} size={112} />
						<div className={styles.profileText}>
							<h1 className={page.title}>{detail.name}</h1>
							<div className={styles.facts}>
								<span>{t('songs_count', { count: detail.trackCount })}</span>
								<Numeric>{formatDuration(detail.totalDurationMs)}</Numeric>
							</div>
							<div className={styles.actions}>
								<Button variant="primary" iconFilled icon={PlayGlyph} disabled={songs.length === 0} onClick={play}>
									{t('player_play')}
								</Button>
								<Button icon={ShuffleGlyph} disabled={songs.length === 0} onClick={shuffle}>
									{t('player_shuffle')}
								</Button>
							</div>
						</div>
					</div>
				)}
			</QueryState>
			<QueryState {...songsQuery} empty={songs.length === 0} onRetry={() => void songsQuery.refetch()}>
				{() => <SongTable songs={songs} artistId={artistId} />}
			</QueryState>
		</div>
	);
}
