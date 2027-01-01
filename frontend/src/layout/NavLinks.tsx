import { Link, useLocation } from 'react-router';
import { useTranslation } from '../i18n/useTranslation';
import { Icon } from '../ui';
import { navItems, sectionOf } from './navigation';
import { UploadMark } from './UploadMark';

const stripPaths: ReadonlySet<string> = new Set(['/library', '/artists']);

export function NavLinks({ className, linkClassName }: { className: string | undefined; linkClassName: string | undefined }) {
	const { t } = useTranslation();
	const { pathname } = useLocation();
	const section = sectionOf(pathname);
	return (
		<nav aria-label={t('bottom_nav_aria_label')} className={className}>
			{navItems.map((item) => {
				const active = (item.sections as readonly string[]).includes(section);
				const current = pathname === item.to ? 'page' : active || undefined;
				return (
					<Link key={item.to} to={item.to} className={linkClassName} aria-current={current}>
						<Icon glyph={item.icon} size={20} />
						<span>{t(item.labelKey)}</span>
						{item.to === '/library' && !stripPaths.has(pathname) ? <UploadMark /> : null}
					</Link>
				);
			})}
		</nav>
	);
}
