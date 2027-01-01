import type { PlaylistDto } from '../../../api/client';
import { CoverMosaic } from './CoverMosaic';
import styles from './cover.module.css';

export function PlaylistCover({ playlist }: { playlist: Pick<PlaylistDto, 'name' | 'coverSongs'> }) {
	return (
		<span aria-hidden className={styles.frame}>
			<CoverMosaic name={playlist.name} songs={playlist.coverSongs} />
		</span>
	);
}
