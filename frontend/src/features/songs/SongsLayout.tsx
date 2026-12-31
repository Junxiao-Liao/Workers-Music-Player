import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { Tabs } from '../../ui';
import page from '../../styles/page.module.css';
import { AddMusicLink } from './AddMusicLink';
import { useLibraryIsEmpty } from './useLibraryIsEmpty';

type SongsTab = '/library' | '/artists';

export function SongsLayout() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { pathname } = useLocation();
	const empty = useLibraryIsEmpty();
	const tab: SongsTab = pathname.startsWith('/artists') ? '/artists' : '/library';
	return (
		<div>
			<h1 className={page.hidden}>{t('songs_title')}</h1>
			<Tabs<SongsTab>
				label={t('songs_title')}
				size="heading"
				value={tab}
				onValueChange={(next) => void navigate(next)}
				end={empty ? null : <AddMusicLink />}
				tabs={[
					{ value: '/library', label: t('songs_title'), content: <Outlet /> },
					{ value: '/artists', label: t('artists_title'), content: <Outlet /> }
				]}
			/>
		</div>
	);
}
