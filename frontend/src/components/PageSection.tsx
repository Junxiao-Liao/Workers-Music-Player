import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from '../ui';
import { ChevronRightGlyph } from '../ui/icon/glyphs';
import page from '../styles/page.module.css';
import styles from './page-section.module.css';

type PageSectionProps = {
	title: string;
	size?: 'medium' | 'large';
	to?: string;
	children: ReactNode;
};

export function PageSection({ title, size = 'medium', to, children }: PageSectionProps) {
	const id = useId();
	return (
		<section aria-labelledby={id} className={page.section}>
			<h2 id={id} className={size === 'large' ? styles.large : page.heading}>
				{to ? (
					<Link to={to} className={page.headingLink}>
						{title}
						<Icon glyph={ChevronRightGlyph} size={16} />
					</Link>
				) : (
					title
				)}
			</h2>
			{children}
		</section>
	);
}
