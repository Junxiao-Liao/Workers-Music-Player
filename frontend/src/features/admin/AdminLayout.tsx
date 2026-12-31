import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { canAdminister } from '../../domain/permissions';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { Tabs } from '../../ui';
import page from '../../styles/page.module.css';
import { NotFoundPage } from '../placeholder/AppErrorPage';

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
	const access = useLibraryAccess();
	const section = sections.find(({ value }) => pathname.startsWith(value)) ?? sections[0];
	if (!canAdminister(access)) return <NotFoundPage />;
	return (
		<div>
			<h1 className={page.hidden}>{t('admin_dashboard_title')}</h1>
			<Tabs<Section>
				label={t('admin_dashboard_title')}
				size="heading"
				value={section.value}
				onValueChange={(next) => void navigate(next)}
				tabs={sections.map(({ value, labelKey }) => ({ value, label: t(labelKey), content: <Outlet /> }))}
			/>
		</div>
	);
}
