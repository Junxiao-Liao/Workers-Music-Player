import { Link } from 'react-router';
import type { LibraryDto } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { Artwork } from '../../ui';
import { LibraryFacts } from './LibraryFacts';
import styles from './library-cards.module.css';

export function LibraryCards({ libraries }: { libraries: readonly LibraryDto[] }) {
	const { t } = useTranslation();
	return (
		<div className={styles.shelf}>
			<ul aria-label={t('nav_libraries')} className={styles.cards}>
				{libraries.map((library) => (
					<li key={library.id}>
						<Link to={`/libraries/${library.id}`} className={styles.card}>
							<span aria-hidden className={styles.cover}>
								<Artwork name={library.name} size="fill" />
							</span>
							<span className={styles.text}>
								<span className={styles.name}>{library.name}</span>
								<span className={styles.facts}>
									<LibraryFacts library={library} />
								</span>
							</span>
						</Link>
					</li>
				))}
			</ul>
		</div>
	);
}
