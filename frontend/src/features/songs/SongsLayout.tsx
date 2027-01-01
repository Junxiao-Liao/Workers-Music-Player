import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { useTranslation } from '../../i18n/useTranslation';
import page from '../../styles/page.module.css';
import { Tabs } from '../../ui';
import type { HeaderSlot } from './HeaderTools';
import styles from './songs-layout.module.css';

type SongsTab = '/library' | '/artists';

export function SongsLayout() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { pathname } = useLocation();
	const [slot, setSlot] = useState<HeaderSlot>(null);
	const tab: SongsTab = pathname.startsWith('/artists') ? '/artists' : '/library';
	const content = <Outlet context={slot} />;
	return (
		<>
			<h1 className={page.hidden}>{t('songs_title')}</h1>
			<Tabs<SongsTab>
				label={t('songs_title')}
				size="heading"
				sticky
				value={tab}
				onValueChange={(next) => void navigate(next)}
				end={<div ref={setSlot} className={styles.tools} />}
				tabs={[
					{ value: '/library', label: t('songs_title'), content },
					{ value: '/artists', label: t('artists_title'), content }
				]}
			/>
		</>
	);
}
