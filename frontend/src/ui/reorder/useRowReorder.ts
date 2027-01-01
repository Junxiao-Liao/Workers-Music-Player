import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Scroller } from './scroller';

export type RowDrag = {
	id: string;
	from: number;
	to: number;
	shift: number;
};

type DragOrigin = {
	pointerY: number;
	scrolled: number;
};

type ReorderInput = {
	scroller: Scroller;
	first?: number;
	count: number;
	rowHeight: number;
	onMove: (itemId: string, targetIndex: number) => void;
};

const edgePx = 48;
const maximumSpeedPx = 14;

function edgeSpeed(pointerY: number, { top, bottom }: Pick<DOMRect, 'top' | 'bottom'>): number {
	const intoTop = top + edgePx - pointerY;
	const intoBottom = pointerY - (bottom - edgePx);
	if (intoTop > 0) return -Math.min(1, intoTop / edgePx) * maximumSpeedPx;
	if (intoBottom > 0) return Math.min(1, intoBottom / edgePx) * maximumSpeedPx;
	return 0;
}

export function rowShift(index: number, drag: RowDrag | null, rowHeight: number): number {
	if (!drag) return 0;
	if (index === drag.from) return drag.shift;
	if (index > drag.from && index <= drag.to) return -rowHeight;
	if (index < drag.from && index >= drag.to) return rowHeight;
	return 0;
}

export function useRowReorder({ scroller, first = 0, count, rowHeight, onMove }: ReorderInput) {
	const [drag, setDrag] = useState<RowDrag | null>(null);
	const origin = useRef<DragOrigin>({ pointerY: 0, scrolled: 0 });
	const pointerY = useRef(0);
	const active = drag !== null;

	useEffect(() => {
		if (!active) return undefined;
		let frame = 0;
		const follow = () => {
			scroller.scrollBy(edgeSpeed(pointerY.current, scroller.bounds()));
			const travelled = pointerY.current - origin.current.pointerY + scroller.scrolled() - origin.current.scrolled;
			setDrag((current) => {
				if (!current) return null;
				const shift = Math.max((first - current.from) * rowHeight, Math.min((count - 1 - current.from) * rowHeight, travelled));
				return shift === current.shift ? current : { ...current, shift, to: current.from + Math.round(shift / rowHeight) };
			});
			frame = requestAnimationFrame(follow);
		};
		frame = requestAnimationFrame(follow);
		return () => cancelAnimationFrame(frame);
	}, [active, first, count, rowHeight, scroller]);

	const handleProps = (id: string, index: number) => ({
		onPointerDown: (event: PointerEvent<HTMLElement>) => {
			if (event.button !== 0) return;
			event.currentTarget.setPointerCapture(event.pointerId);
			pointerY.current = event.clientY;
			origin.current = { pointerY: event.clientY, scrolled: scroller.scrolled() };
			setDrag({ id, from: index, to: index, shift: 0 });
		},
		onPointerMove: (event: PointerEvent<HTMLElement>) => {
			pointerY.current = event.clientY;
		},
		onPointerUp: () => {
			if (drag && drag.to !== drag.from) onMove(drag.id, drag.to);
			setDrag(null);
		},
		onPointerCancel: () => setDrag(null)
	});

	return { drag, handleProps };
}
