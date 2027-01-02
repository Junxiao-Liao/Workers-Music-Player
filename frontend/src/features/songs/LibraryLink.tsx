import { Link } from 'react-router';
import type { TrackDto } from '../../api/client';
import styles from './songs.module.css';

export function LibraryLink({ song }: { song: Pick<TrackDto, 'tenantId' | 'libraryName'> }) {
	return (
		<Link to={`/libraries/${song.tenantId}`} className={styles.artistLink}>
			{song.libraryName}
		</Link>
	);
}
