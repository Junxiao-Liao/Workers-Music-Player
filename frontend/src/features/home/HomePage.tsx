import type { HomeDto } from '../../api/client';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { PageSection } from '../../components/PageSection';
import { QueryState } from '../../components/QueryState';
import { useTranslation } from '../../i18n/useTranslation';
import { useHomeQuery } from '../../queries/home';
import page from '../../styles/page.module.css';
import { PageState } from '../../ui';
import { LibraryCards } from '../libraries/LibraryCards';
import { SongTiles } from '../songs/SongTiles';
import { AddFirstMusic } from './AddFirstMusic';
import { ContinueListening } from './ContinueListening';
import { HomeSkeleton } from './HomeSkeleton';
import { homeSongLimit } from './home-limits';
import styles from './home.module.css';

const shown = { resumes: 4, libraries: 4 };

function HomeSections({ home }: { home: HomeDto }) {
	const { t } = useTranslation();
	return (
		<div className={styles.sections}>
			{home.continueListening.length > 0 ? (
				<PageSection size="large" title={t('home_continue_listening')}>
					<ContinueListening entries={home.continueListening.slice(0, shown.resumes)} />
				</PageSection>
			) : null}
			{home.recentlyAdded.length > 0 ? (
				<PageSection title={t('settings_sort_recent')} to="/library?sort=createdAt:desc">
					<SongTiles songs={home.recentlyAdded} />
				</PageSection>
			) : null}
			{home.libraries.length > 0 ? (
				<PageSection title={t('nav_libraries')} to="/libraries">
					<LibraryCards libraries={home.libraries.slice(0, shown.libraries)} />
				</PageSection>
			) : null}
		</div>
	);
}

const hasNoSongs = ({ continueListening, recentlyAdded, libraries }: HomeDto) =>
	continueListening.length === 0 && recentlyAdded.length === 0 && libraries.every(({ trackCount }) => trackCount === 0);

export function HomePage() {
	const { t } = useTranslation();
	const query = useHomeQuery(homeSongLimit);
	const empty = !query.data || hasNoSongs(query.data);
	const filled = query.isPending || (query.data !== undefined && !empty);
	return (
		<div className={styles.home}>
			{filled ? <h1 className={page.hidden}>{t('nav_home')}</h1> : <ScreenHeader title={t('nav_home')} />}
			<QueryState
				{...query}
				loading={<HomeSkeleton />}
				empty={empty}
				failure="page"
				emptyState={<PageState message={t('songs_empty')} action={<AddFirstMusic />} />}
				onRetry={() => void query.refetch()}
			>
				{(home) => <HomeSections home={home} />}
			</QueryState>
		</div>
	);
}
