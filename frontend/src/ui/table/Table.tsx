import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from '../icon/Icon';
import { AscendingGlyph, DescendingGlyph } from '../icon/glyphs';
import { withVars } from '../lib/css-vars';
import { cx } from '../lib/cx';
import styles from './table.module.css';

export type TableColumns = { compact: string; regular: string; wide: string };
export type SortDirection = 'asc' | 'desc';

type CellAlign = 'start' | 'center' | 'end';

type CellProps = {
	children?: ReactNode;
	from?: 'compact' | 'regular' | 'wide';
	align?: CellAlign;
	numeric?: boolean;
	controls?: boolean;
	besideArtwork?: boolean;
};

function cellClass({ from = 'compact', align = 'start', numeric = false, controls = false, besideArtwork = false }: CellProps) {
	return cx(
		styles.cell,
		numeric && styles.numeric,
		controls && styles.controls,
		besideArtwork && styles.besideArtwork,
		align !== 'start' && styles[align],
		from !== 'compact' && styles[from]
	);
}

export function Table({ label, columns, rowCount, children }: { label: string; columns: TableColumns; rowCount: number; children: ReactNode }) {
	return (
		<div
			role="table"
			aria-label={label}
			aria-rowcount={rowCount + 1}
			className={styles.table}
			style={withVars({
				'--ui-columns-compact': columns.compact,
				'--ui-columns-regular': columns.regular,
				'--ui-columns-wide': columns.wide
			})}
		>
			{children}
		</div>
	);
}

export function TableHead({ children }: { children: ReactNode }) {
	return (
		<div role="rowgroup" className={styles.headGroup}>
			<div role="row" aria-rowindex={1} className={styles.head}>
				{children}
			</div>
		</div>
	);
}

type HeaderCellProps = CellProps & {
	label?: string;
	sort?: { direction: SortDirection | null; onSort: () => void };
};

const sortNames = { asc: 'ascending', desc: 'descending' } as const;

export function HeaderCell({ label, sort, children, ...look }: HeaderCellProps) {
	return (
		<div role="columnheader" aria-label={label} aria-sort={sort?.direction ? sortNames[sort.direction] : undefined} className={cellClass(look)}>
			{sort ? (
				<button type="button" className={cx(styles.sort, sort.direction && styles.sorted)} onClick={sort.onSort}>
					{children}
					{sort.direction ? <Icon glyph={sort.direction === 'asc' ? AscendingGlyph : DescendingGlyph} size={12} /> : null}
				</button>
			) : (
				children
			)}
		</div>
	);
}

type TableRowProps = {
	index: number;
	current?: boolean;
	selected?: boolean;
	children: ReactNode;
};

export function TableRow({ index, current = false, selected = false, children }: TableRowProps) {
	return (
		<div role="row" aria-rowindex={index + 2} aria-current={current || undefined} data-selected={selected || undefined} className={cx(styles.row, current && styles.current)}>
			{children}
		</div>
	);
}

export function Cell(props: CellProps) {
	return (
		<div role="cell" className={cellClass(props)}>
			{props.children}
		</div>
	);
}

type TitleCellProps = {
	artwork?: ReactNode;
	title: string;
	subtitle?: ReactNode;
} & ({ onSelect: () => void } | { to: string });

export function TitleCell({ artwork, title, subtitle, ...target }: TitleCellProps) {
	return (
		<div role="cell" className={styles.title}>
			{artwork}
			<div className={styles.titleText}>
				{'to' in target ? (
					<Link to={target.to} className={styles.titleAction}>
						{title}
					</Link>
				) : (
					<button type="button" className={styles.titleAction} onClick={target.onSelect}>
						{title}
					</button>
				)}
				{subtitle ? <span className={styles.subtitle}>{subtitle}</span> : null}
			</div>
		</div>
	);
}
