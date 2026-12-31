import { useTranslation } from 'react-i18next';
import type { HomeDto } from '../../api/client';
import { QueryState } from '../../components/QueryState';
import { useHomeQuery } from '../../queries/home';
import { EmptyState } from '../../ui';
import page from '../../styles/page.module.css';
import { AddMusicLink } from '../songs/AddMusicLink';
import { ContinueListening } from './ContinueListening';
import { PageSection } from '../../components/PageSection';
import { PlaylistLinks } from './PlaylistLinks';
import { SongTiles } from './SongTiles';

const shown = { resumes: 6, songs: 12, playlists: 6 };

function HomeSections({ home }: { home: HomeDto }) {
	const { t } = useTranslation();
	return (
		<>
			{home.continueListening.length > 0 ? (
				<PageSection title={t('home_continue_listening')}>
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
					<PlaylistLinks playlists={home.playlists.slice(0, shown.playlists)} />
				</PageSection>
			) : null}
		</>
	);
}

export function HomePage() {
	const { t } = useTranslation();
	const query = useHomeQuery(shown.songs);
	const empty = [query.data?.continueListening, query.data?.recentlyAdded, query.data?.playlists].every((items) => !items?.length);
	return (
		<div className={page.page}>
			<h1 className={page.hidden}>{t('nav_home')}</h1>
			<QueryState
				{...query}
				empty={empty}
				emptyState={<EmptyState message={t('songs_empty')} action={<AddMusicLink primary />} />}
				onRetry={() => void query.refetch()}
			>
				{(home) => <HomeSections home={home} />}
			</QueryState>
		</div>
	);
}
