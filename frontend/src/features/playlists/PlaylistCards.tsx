import { Link } from 'react-router';
import type { PlaylistDto } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { PlaylistCover } from './cover/PlaylistCover';
import styles from './playlist-cards.module.css';

export function PlaylistCards({ playlists }: { playlists: readonly PlaylistDto[] }) {
	const { t } = useTranslation();
	return (
		<div className={styles.shelf}>
			<ul aria-label={t('playlists_title')} className={styles.cards}>
				{playlists.map((playlist) => (
					<li key={playlist.id}>
						<Link to={`/playlists/${playlist.id}`} className={styles.card}>
							<span className={styles.cover}>
								<PlaylistCover playlist={playlist} />
							</span>
							<span className={styles.text}>
								<span className={styles.name}>{playlist.name}</span>
								<span className={styles.count}>{t('songs_count', { count: playlist.trackCount })}</span>
							</span>
						</Link>
					</li>
				))}
			</ul>
		</div>
	);
}
