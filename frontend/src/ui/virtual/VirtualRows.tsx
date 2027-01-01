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
	label?: string;
	role?: 'rowgroup' | 'list' | 'presentation';
	drag?: RowDrag | null;
	ref?: Ref<VirtualRowsHandle>;
};

const phoneRowHeight = 62;
const desktopRowHeight = 56;
const tallRowsQuery = `${phoneQuery}, (pointer: coarse)`;

export const useRowHeight = (): number => (useMediaQuery(tallRowsQuery) ? phoneRowHeight : desktopRowHeight);

export function VirtualRows<Item>({ items, itemKey, renderRow, stickyTop = 0, label, role = 'rowgroup', drag = null, ref }: VirtualRowsProps<Item>) {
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
		<div ref={listRef} role={role} aria-label={label} className={styles.rows} style={{ height }}>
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
