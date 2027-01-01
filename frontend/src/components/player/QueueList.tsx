import { useEffect, useMemo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useTranslation } from '../../i18n/useTranslation';
import { elementScroller, rangeKeeping, rowShift } from '../../ui';
import type { QueueLook, QueueSlice } from './queue-view';
import { QueueRow } from './QueueRow';
import styles from './queue.module.css';
import { useQueueRows } from './useQueueRows';

const looks: Readonly<Record<QueueLook, { rowHeight: number; artSize: number }>> = {
	panel: { rowHeight: 56, artSize: 40 },
	stage: { rowHeight: 62, artSize: 44 }
};
const fadedEnd = 40;

export function QueueList({ items, start, look }: QueueSlice & { look: QueueLook }) {
	const { t } = useTranslation();
	const { rowHeight, artSize } = looks[look];
	const element = useRef<HTMLDivElement>(null);
	const scroller = useMemo(() => elementScroller(element), []);
	const { currentItemId, drag, rowProps } = useQueueRows({
		items,
		start,
		rowHeight,
		scroller,
		onStepped: (index) => virtualizer.scrollToIndex(index)
	});
	const virtualizer = useVirtualizer({
		count: items.length,
		getScrollElement: () => element.current,
		getItemKey: (index) => items[index]?.id ?? index,
		estimateSize: () => rowHeight,
		overscan: 6,
		paddingEnd: fadedEnd,
		rangeExtractor: rangeKeeping(drag?.from)
	});

	useEffect(() => {
		element.current?.scrollTo({ top: 0 });
	}, [currentItemId]);

	return (
		<div ref={element} className={styles.scroller}>
			<div role="list" aria-label={t('queue_title')} className={styles.rows} style={{ height: virtualizer.getTotalSize() }}>
				{virtualizer.getVirtualItems().map(({ index, key }) => {
					const item = items[index];
					return item ? (
						<div
							key={key}
							role="presentation"
							className={styles.slot}
							data-dragging={drag?.from === index || undefined}
							data-settling={(drag && drag.from !== index) || undefined}
							style={{ height: rowHeight, transform: `translateY(${index * rowHeight + rowShift(index, drag, rowHeight)}px)` }}
						>
							<QueueRow {...rowProps(item, index)} artSize={artSize} />
						</div>
					) : null;
				})}
			</div>
		</div>
	);
}
