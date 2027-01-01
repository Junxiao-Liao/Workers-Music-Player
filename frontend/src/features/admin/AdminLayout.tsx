import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { canAdminister } from '../../domain/permissions';
import { useDesktop } from '../../hooks/useDesktop';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { useTranslation } from '../../i18n/useTranslation';
import { Tabs } from '../../ui';
import page from '../../styles/page.module.css';
import { NotFoundPage } from '../placeholder/AppErrorPage';
import type { ToolsPlace } from './AdminTools';
import styles from './admin.module.css';

const sections = [
	{ value: '/admin/people', labelKey: 'admin_people' },
	{ value: '/admin/libraries', labelKey: 'admin_tenants' },
	{ value: '/admin/storage', labelKey: 'admin_storage' }
] as const;

type Section = (typeof sections)[number]['value'];

export function AdminLayout() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { pathname } = useLocation();
	const desktop = useDesktop();
	const [toolsPlace, setToolsPlace] = useState<ToolsPlace>(null);
	const access = useLibraryAccess();
	const section = sections.find(({ value }) => pathname.startsWith(value)) ?? sections[0];
	if (!canAdminister(access)) return <NotFoundPage />;
	return (
		<div className={styles.admin}>
			<h1 className={page.hidden}>{t('admin_dashboard_title')}</h1>
			<Tabs<Section>
				label={t('admin_dashboard_title')}
				size="heading"
				value={section.value}
				onValueChange={(next) => void navigate(next)}
				tabs={sections.map(({ value, labelKey }) => ({ value, label: t(labelKey), content: <Outlet context={desktop ? toolsPlace : null} /> }))}
				end={desktop ? <div ref={setToolsPlace} /> : null}
			/>
		</div>
	);
}
