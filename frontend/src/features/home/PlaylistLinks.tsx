import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { PlaylistDto } from '../../api/client';
import { Artwork } from '../../ui';
import styles from './home.module.css';

export function PlaylistLinks({ playlists }: { playlists: readonly PlaylistDto[] }) {
	const { t } = useTranslation();
	return (
		<ul className={styles.playlists}>
			{playlists.map((playlist) => (
				<li key={playlist.id}>
					<Link to={`/playlists/${playlist.id}`} className={styles.playlist}>
						<Artwork name={playlist.name} size={40} />
						<span className={styles.playlistText}>
							<span className={styles.title}>{playlist.name}</span>
							<span className={styles.detail}>{t('songs_count', { count: playlist.trackCount })}</span>
						</span>
					</Link>
				</li>
			))}
		</ul>
	);
}
