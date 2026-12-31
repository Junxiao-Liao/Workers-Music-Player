import { useImperativeHandle, type ReactNode, type Ref } from 'react';
import { phoneQuery, useMediaQuery } from '../lib/useMediaQuery';
import { rowShift, type RowDrag } from '../reorder/useRowReorder';
import { useWindowVirtualList } from './useWindowVirtualList';
import styles from './virtual.module.css';

export type VirtualRowsHandle = { scrollToRow: (index: number) => void };

type VirtualRowsProps<Item> = {
	items: readonly Item[];
	itemKey: (item: Item) => string;
	renderRow: (item: Item, index: number) => ReactNode;
	stickyTop?: number;
	role?: 'rowgroup' | 'list' | 'presentation';
	drag?: RowDrag | null;
	ref?: Ref<VirtualRowsHandle>;
};

const phoneRowHeight = 56;
const desktopRowHeight = 44;
const tallRowsQuery = `${phoneQuery}, (pointer: coarse)`;

export const useRowHeight = (): number => (useMediaQuery(tallRowsQuery) ? phoneRowHeight : desktopRowHeight);

export function VirtualRows<Item>({ items, itemKey, renderRow, stickyTop = 0, role = 'rowgroup', drag = null, ref }: VirtualRowsProps<Item>) {
	const rowHeight = useRowHeight();
	const keyAt = (index: number) => {
		const item = items[index];
		return item === undefined ? String(index) : itemKey(item);
	};
	const { listRef, height, rows, measureRow, scrollToRow } = useWindowVirtualList({
		count: items.length,
		rowHeight,
		kept: drag?.from,
		itemKey: keyAt,
		stickyTop
	});
	useImperativeHandle(ref, () => ({ scrollToRow }));

	return (
		<div ref={listRef} role={role} className={styles.rows} style={{ height }}>
			{rows.map(({ index, key, offset }) => {
				const item = items[index];
				return item === undefined ? null : (
					<div
						key={key}
						ref={measureRow}
						role="presentation"
						data-index={index}
						className={styles.row}
						data-dragging={drag?.from === index || undefined}
						data-settling={(drag && drag.from !== index) || undefined}
						style={{ transform: `translateY(${offset + rowShift(index, drag, rowHeight)}px)` }}
					>
						{renderRow(item, index)}
					</div>
				);
			})}
		</div>
	);
}
