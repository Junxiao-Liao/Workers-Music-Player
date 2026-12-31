import { useImperativeHandle, type ReactNode, type Ref } from 'react';
import { phoneQuery, useMediaQuery } from '../lib/useMediaQuery';
import { useWindowVirtualList } from './useWindowVirtualList';
import styles from './virtual.module.css';

export type VirtualRowsHandle = { scrollToRow: (index: number) => void };

type VirtualRowsProps<Item> = {
	items: readonly Item[];
	itemKey: (item: Item) => string;
	renderRow: (item: Item, index: number) => ReactNode;
	stickyTop?: number;
	role?: 'rowgroup' | 'list' | 'presentation';
	ref?: Ref<VirtualRowsHandle>;
};

const phoneRowHeight = 56;
const desktopRowHeight = 44;

export function VirtualRows<Item>({ items, itemKey, renderRow, stickyTop = 0, role = 'rowgroup', ref }: VirtualRowsProps<Item>) {
	const phone = useMediaQuery(`${phoneQuery}, (pointer: coarse)`);
	const keyAt = (index: number) => {
		const item = items[index];
		return item === undefined ? String(index) : itemKey(item);
	};
	const { listRef, height, rows, measureRow, scrollToRow } = useWindowVirtualList({
		count: items.length,
		rowHeight: phone ? phoneRowHeight : desktopRowHeight,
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
						style={{ transform: `translateY(${offset}px)` }}
					>
						{renderRow(item, index)}
					</div>
				);
			})}
		</div>
	);
}
