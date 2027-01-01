import { Link } from 'react-router';
import type { PlaylistDto } from '../../api/client';
import { formatDuration } from '../../components/player/format';
import { useTranslation } from '../../i18n/useTranslation';
import { Numeric } from '../../ui';
import { PlaylistCover } from './cover/PlaylistCover';
import styles from './playlist-tiles.module.css';

export function PlaylistTiles({ playlists }: { playlists: readonly PlaylistDto[] }) {
	const { t } = useTranslation();
	return (
		<ul aria-label={t('playlists_title')} className={styles.tiles}>
			{playlists.map((playlist) => (
				<li key={playlist.id}>
					<Link to={`/playlists/${playlist.id}`} className={styles.tile}>
						<span className={styles.cover}>
							<PlaylistCover playlist={playlist} />
						</span>
						<span className={styles.name}>{playlist.name}</span>
						<span className={styles.facts}>
							<span>{t('songs_count', { count: playlist.trackCount })}</span>
							{playlist.trackCount > 0 ? <Numeric>{formatDuration(playlist.totalDurationMs)}</Numeric> : null}
						</span>
					</Link>
				</li>
			))}
		</ul>
	);
}
