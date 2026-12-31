import { useLayoutEffect, useRef, useState } from 'react';
import { defaultRangeExtractor, useWindowVirtualizer, type Range } from '@tanstack/react-virtual';

type WindowVirtualListOptions = {
	count: number;
	rowHeight: number;
	itemKey: (index: number) => string;
	overscan?: number;
	stickyTop?: number;
	kept?: number | undefined;
};

export const rangeKeeping = (kept: number | undefined) => (range: Range) => {
	const visible = defaultRangeExtractor(range);
	return kept === undefined || visible.includes(kept) ? visible : [...visible, kept].sort((a, b) => a - b);
};

export function useWindowVirtualList({ count, rowHeight, itemKey, overscan = 10, stickyTop = 0, kept }: WindowVirtualListOptions) {
	const listRef = useRef<HTMLDivElement>(null);
	const [scrollMargin, setScrollMargin] = useState(0);

	useLayoutEffect(() => {
		const locate = () => {
			if (listRef.current) setScrollMargin(Math.round(listRef.current.getBoundingClientRect().top + window.scrollY));
		};
		const observer = new ResizeObserver(locate);
		locate();
		observer.observe(document.body);
		return () => observer.disconnect();
	}, []);

	const virtualizer = useWindowVirtualizer({
		count,
		estimateSize: () => rowHeight,
		getItemKey: itemKey,
		overscan,
		scrollMargin,
		scrollPaddingStart: stickyTop,
		rangeExtractor: rangeKeeping(kept)
	});

	return {
		listRef,
		height: virtualizer.getTotalSize(),
		rows: virtualizer.getVirtualItems().map(({ index, key, start }) => ({ index, key: String(key), offset: start - scrollMargin })),
		measureRow: virtualizer.measureElement,
		scrollToRow: (index: number) => virtualizer.scrollToIndex(index, { align: 'start' })
	};
}
