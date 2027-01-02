import { Link } from 'react-router';
import type { LibraryDto } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { Artwork } from '../../ui';
import { LibraryFacts } from './LibraryFacts';
import styles from './library-tiles.module.css';

export function LibraryTiles({ libraries }: { libraries: readonly LibraryDto[] }) {
	const { t } = useTranslation();
	return (
		<ul aria-label={t('nav_libraries')} className={styles.tiles}>
			{libraries.map((library) => (
				<li key={library.id}>
					<Link to={`/libraries/${library.id}`} className={styles.tile}>
						<span aria-hidden className={styles.cover}>
							<Artwork name={library.name} size="fill" />
						</span>
						<span className={styles.name}>{library.name}</span>
						<span className={styles.facts}>
							<LibraryFacts library={library} />
						</span>
					</Link>
				</li>
			))}
		</ul>
	);
}
