import { PageSection } from '../../components/PageSection';
import { useTranslation } from '../../i18n/useTranslation';
import { useHomeQuery } from '../../queries/home';
import { homeSongLimit } from '../home/home-limits';
import { SongTiles } from '../songs/SongTiles';

export function SearchStart() {
	const { t } = useTranslation();
	const songs = useHomeQuery(homeSongLimit).data?.recentlyAdded ?? [];
	if (songs.length === 0) return null;
	return (
		<PageSection title={t('settings_sort_recent')}>
			<SongTiles songs={songs} />
		</PageSection>
	);
}
