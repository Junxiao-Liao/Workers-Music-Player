import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { canEdit } from '../../domain/permissions';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { useTranslation } from '../../i18n/useTranslation';
import page from '../../styles/page.module.css';
import { Tabs } from '../../ui';
import { refreshOutdatedApp } from '../upload/converter-check';
import { DropOverlay } from '../upload/DropOverlay';
import { showStrip } from '../upload/upload-news';
import { clearFinished } from '../upload/uploads';
import { UploadStrip } from '../upload/UploadStrip';
import { useAddMusic } from '../upload/useAddMusic';
import { useFileDrop } from '../upload/useFileDrop';
import type { HeaderSlot } from './HeaderTools';
import styles from './songs-layout.module.css';

type SongsTab = '/library' | '/artists';

const attendUploads = () => {
	const hideStrip = showStrip();
	return () => {
		hideStrip();
		clearFinished();
	};
};

export function SongsLayout() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { pathname } = useLocation();
	const [slot, setSlot] = useState<HeaderSlot>(null);
	const editable = canEdit(useLibraryAccess());
	const dragging = useFileDrop(editable, useAddMusic());
	const tab: SongsTab = pathname.startsWith('/artists') ? '/artists' : '/library';
	const content = <Outlet context={slot} />;

	useEffect(attendUploads, []);
	useEffect(() => {
		if (editable) void refreshOutdatedApp();
	}, [editable]);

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
				banner={<UploadStrip />}
				tabs={[
					{ value: '/library', label: t('songs_title'), content },
					{ value: '/artists', label: t('artists_title'), content }
				]}
			/>
			{dragging ? <DropOverlay /> : null}
		</>
	);
}
