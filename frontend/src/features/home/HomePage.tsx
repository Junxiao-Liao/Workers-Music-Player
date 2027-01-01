import type { HomeDto } from '../../api/client';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { PageSection } from '../../components/PageSection';
import { QueryState } from '../../components/QueryState';
import { useTranslation } from '../../i18n/useTranslation';
import { useHomeQuery } from '../../queries/home';
import page from '../../styles/page.module.css';
import { PageState } from '../../ui';
import { PlaylistCards } from '../playlists/PlaylistCards';
import { AddMusicLink } from '../songs/AddMusicLink';
import { SongTiles } from '../songs/SongTiles';
import { ContinueListening } from './ContinueListening';
import { HomeSkeleton } from './HomeSkeleton';
import { homeSongLimit } from './home-limits';
import styles from './home.module.css';

const shown = { resumes: 4, playlists: 4 };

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
			{home.playlists.length > 0 ? (
				<PageSection title={t('nav_playlists')} to="/playlists">
					<PlaylistCards playlists={home.playlists.slice(0, shown.playlists)} />
				</PageSection>
			) : null}
		</div>
	);
}

export function HomePage() {
	const { t } = useTranslation();
	const query = useHomeQuery(homeSongLimit);
	const empty = [query.data?.continueListening, query.data?.recentlyAdded, query.data?.playlists].every((items) => !items?.length);
	const filled = query.isPending || (query.data !== undefined && !empty);
	return (
		<div className={styles.home}>
			{filled ? <h1 className={page.hidden}>{t('nav_home')}</h1> : <ScreenHeader title={t('nav_home')} />}
			<QueryState
				{...query}
				loading={<HomeSkeleton />}
				empty={empty}
				failure="page"
				emptyState={<PageState message={t('songs_empty')} action={<AddMusicLink primary />} />}
				onRetry={() => void query.refetch()}
			>
				{(home) => <HomeSections home={home} />}
			</QueryState>
		</div>
	);
}
