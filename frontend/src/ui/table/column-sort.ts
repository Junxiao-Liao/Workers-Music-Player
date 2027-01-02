import type { ReactNode } from 'react';
import type { SortDirection } from './Table';

export type ColumnSort<K extends string = string> = {
	field: K;
	direction: SortDirection;
};

export type ColumnSorting<K extends string = string> = {
	sort: ColumnSort<K>;
	onSort: (next: ColumnSort<K>) => void;
};

export type ColumnAlign = 'start' | 'center' | 'end';
export type ColumnBreakpoint = 'compact' | 'regular' | 'wide';

export type SortableColumn<T, K extends string = string> = {
	key: string;
	label?: ReactNode;
	ariaLabel?: string;
	sortKey?: K;
	defaultDirection?: SortDirection;
	from?: ColumnBreakpoint;
	align?: ColumnAlign;
	numeric?: boolean;
	controls?: boolean;
	besideArtwork?: boolean;
	rawCell?: boolean;
	render: (item: T, index: number) => ReactNode;
};

export type ColumnSortOption<K extends string = string> = {
	sortKey?: K;
	label?: ReactNode;
	ariaLabel?: string;
	defaultDirection?: SortDirection;
};

const reversedDirection: Record<SortDirection, SortDirection> = {
	asc: 'desc',
	desc: 'asc'
};

const isSortDirection = (value: string | undefined): value is SortDirection => value === 'asc' || value === 'desc';

export function columnDirection<K extends string>(current: ColumnSort<K> | null, field: K): SortDirection | null {
	return current?.field === field ? current.direction : null;
}

export function toggleColumnSort<K extends string>(
	current: ColumnSort<K> | null,
	field: K,
	defaultDirection: SortDirection = 'asc'
): ColumnSort<K> {
	return current?.field === field
		? { field, direction: reversedDirection[current.direction] }
		: { field, direction: defaultDirection };
}

export function formatColumnSort<K extends string>(sort: ColumnSort<K>): `${K}:${SortDirection}` {
	return `${sort.field}:${sort.direction}`;
}

export function parseColumnSort<K extends string>(value: string | null | undefined, fields: readonly K[]): ColumnSort<K> | null {
	if (!value) return null;
	const parts = value.split(':');
	if (parts.length !== 2) return null;
	const [field, direction] = parts;
	if (!field || !isSortDirection(direction)) return null;
	const matched = fields.find((candidate) => candidate === field);
	return matched === undefined ? null : { field: matched, direction };
}
