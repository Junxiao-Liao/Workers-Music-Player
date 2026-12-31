import { Fragment } from 'react';
import { Link } from 'react-router';
import type { TrackDto } from '../../api/client';
import styles from './songs.module.css';

export function ArtistLinks({ artists }: Pick<TrackDto, 'artists'>) {
	return artists.map((artist, index) => (
		<Fragment key={artist.id}>
			{index > 0 ? ', ' : null}
			<Link to={`/artists/${artist.id}`} className={styles.artistLink}>
				{artist.name}
			</Link>
		</Fragment>
	));
}
