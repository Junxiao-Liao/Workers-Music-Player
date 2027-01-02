import { IconButton } from '../button/IconButton';
import { SortGlyph } from '../icon/glyphs';
import { Menu } from '../menu/Menu';
import type { MenuAlign } from '../menu/menu-entry';
import { columnDirection, toggleColumnSort, type ColumnSorting, type ColumnSortOption } from './column-sort';
import type { SortDirection } from './Table';

type ColumnSortMenuProps<K extends string = string> = {
	label: string;
	columns: readonly ColumnSortOption<K>[];
	sorting: ColumnSorting<K>;
	align?: MenuAlign;
	toggleDirection?: boolean;
};

type ResolvedOption<K extends string> = {
	sortKey: K;
	label: string;
	defaultDirection?: SortDirection;
};

function resolveOption<K extends string>(column: ColumnSortOption<K>): ResolvedOption<K> | null {
	if (column.sortKey === undefined) return null;
	const label =
		typeof column.label === 'string' && column.label.length > 0
			? column.label
			: typeof column.ariaLabel === 'string' && column.ariaLabel.length > 0
				? column.ariaLabel
				: null;
	return label === null ? null : { sortKey: column.sortKey, label, defaultDirection: column.defaultDirection };
}

export function ColumnSortMenu<K extends string = string>({
	label,
	columns,
	sorting,
	align = 'end',
	toggleDirection = true
}: ColumnSortMenuProps<K>) {
	const options = columns.flatMap((column) => {
		const resolved = resolveOption(column);
		return resolved === null ? [] : [resolved];
	});
	if (options.length === 0) return null;
	return (
		<Menu
			align={align}
			trigger={<IconButton label={label} icon={SortGlyph} />}
			groups={[
				options.map((option) => {
					const current = columnDirection(sorting.sort, option.sortKey) !== null;
					return {
						label: option.label,
						current,
						onSelect: () => {
							if (toggleDirection || !current) {
								sorting.onSort(toggleColumnSort(sorting.sort, option.sortKey, option.defaultDirection));
							}
						}
					};
				})
			]}
		/>
	);
}
