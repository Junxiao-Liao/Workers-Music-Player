import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { useActiveLibrary } from '../hooks/useActiveLibrary';
import { useSwitchTenantMutation } from '../queries/session';
import { Icon, Menu, showToast } from '../ui';
import { ChevronDownGlyph } from '../ui/icon/glyphs';
import { sectionRoot } from './navigation';
import styles from './shell.module.css';

export function LibraryName() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { pathname } = useLocation();
	const { id, name, libraries } = useActiveLibrary();
	const switchLibrary = useSwitchTenantMutation();
	const label = name ?? t('library_label');
	const others = libraries.filter((library) => library.tenantId !== id);

	if (others.length === 0) return <span className={styles.libraryName}>{label}</span>;

	const open = (tenantId: string) => {
		if (tenantId === id) return;
		switchLibrary.mutate(tenantId, {
			onSuccess: () => navigate(sectionRoot(pathname)),
			onError: () => showToast(t('library_switch_failed'), { tone: 'error' })
		});
	};

	return (
		<Menu
			align="start"
			trigger={
				<button type="button" className={styles.librarySwitcher} disabled={switchLibrary.isPending}>
					<span className={styles.libraryName}>{label}</span>
					<Icon glyph={ChevronDownGlyph} size={16} />
				</button>
			}
			groups={[
				libraries.map((library) => ({
					label: library.tenantName,
					current: library.tenantId === id,
					onSelect: () => open(library.tenantId)
				}))
			]}
		/>
	);
}
