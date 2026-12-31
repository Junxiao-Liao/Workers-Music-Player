import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cx } from '../lib/cx';
import table from '../table/table.module.css';
import styles from './list.module.css';

type ListRowProps = {
	start?: ReactNode;
	title: string;
	subtitle?: ReactNode;
	end?: ReactNode;
	to?: string;
	onSelect?: () => void;
};

export function List({ label, children }: { label: string; children: ReactNode }) {
	return (
		<ul aria-label={label} className={styles.list}>
			{children}
		</ul>
	);
}

function RowTitle({ title, to, onSelect }: Pick<ListRowProps, 'title' | 'to' | 'onSelect'>) {
	if (to) {
		return (
			<Link to={to} className={table.titleAction}>
				{title}
			</Link>
		);
	}
	if (onSelect) {
		return (
			<button type="button" className={table.titleAction} onClick={onSelect}>
				{title}
			</button>
		);
	}
	return <span className={styles.plain}>{title}</span>;
}

export function ListRow({ start, title, subtitle, end, to, onSelect }: ListRowProps) {
	return (
		<li className={cx(styles.row, (to || onSelect) && styles.interactive)}>
			{start}
			<div className={styles.text}>
				<RowTitle title={title} to={to} onSelect={onSelect} />
				{subtitle ? <span className={table.subtitle}>{subtitle}</span> : null}
			</div>
			{end ? <div className={styles.end}>{end}</div> : null}
		</li>
	);
}
