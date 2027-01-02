import { Fragment, type Ref } from 'react';
import { phoneQuery, useMediaQuery } from '../lib/useMediaQuery';
import { VirtualRows, type VirtualRowsHandle } from '../virtual/VirtualRows';
import { columnDirection, toggleColumnSort, type ColumnSorting, type SortableColumn } from './column-sort';
import { Cell, HeaderCell, Table, TableHead, TableRow, type TableColumns } from './Table';

type DataTableProps<T, K extends string = string> = {
	label: string;
	columns: TableColumns;
	columnDefs: readonly SortableColumn<T, K>[];
	items: readonly T[];
	itemKey: (item: T) => string;
	rowCurrent?: (item: T) => boolean;
	rowSelected?: (item: T) => boolean;
	stickyTop?: number;
	hideHeadOnPhone?: boolean;
	sorting?: ColumnSorting<K>;
	ref?: Ref<VirtualRowsHandle>;
};

const cellLook = <T, K extends string>(column: SortableColumn<T, K>) => ({
	from: column.from,
	align: column.align,
	numeric: column.numeric,
	controls: column.controls,
	besideArtwork: column.besideArtwork
});

function headerSort<T, K extends string>(column: SortableColumn<T, K>, sorting: ColumnSorting<K> | undefined) {
	if (!sorting || column.sortKey === undefined) return undefined;
	const { sortKey, defaultDirection } = column;
	return {
		direction: columnDirection(sorting.sort, sortKey),
		onSort: () => sorting.onSort(toggleColumnSort(sorting.sort, sortKey, defaultDirection))
	};
}

export function DataTable<T, K extends string = string>({
	label,
	columns,
	columnDefs,
	items,
	itemKey,
	rowCurrent,
	rowSelected,
	stickyTop = 0,
	hideHeadOnPhone = true,
	sorting,
	ref
}: DataTableProps<T, K>) {
	const phone = useMediaQuery(phoneQuery);
	const showHead = !(hideHeadOnPhone && phone);
	return (
		<Table label={label} columns={columns} rowCount={items.length}>
			{showHead ? (
				<TableHead>
					{columnDefs.map((column) => (
						<HeaderCell key={column.key} label={column.ariaLabel} sort={headerSort(column, sorting)} {...cellLook(column)}>
							{column.label}
						</HeaderCell>
					))}
				</TableHead>
			) : null}
			<VirtualRows
				ref={ref}
				items={items}
				itemKey={itemKey}
				stickyTop={stickyTop}
				renderRow={(item, index) => (
					<TableRow index={index} current={rowCurrent?.(item)} selected={rowSelected?.(item)}>
						{columnDefs.map((column) =>
							column.rawCell ? (
								<Fragment key={column.key}>{column.render(item, index)}</Fragment>
							) : (
								<Cell key={column.key} {...cellLook(column)}>
									{column.render(item, index)}
								</Cell>
							)
						)}
					</TableRow>
				)}
			/>
		</Table>
	);
}
