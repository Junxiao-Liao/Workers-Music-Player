import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from '../ui';
import { ChevronRightGlyph } from '../ui/icon/glyphs';
import page from '../styles/page.module.css';

export function PageSection({ title, to, children }: { title: string; to?: string; children: ReactNode }) {
	const id = useId();
	return (
		<section aria-labelledby={id} className={page.section}>
			<h2 id={id} className={page.heading}>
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
