import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';

export type QueueDrag = {
	id: string;
	from: number;
	to: number;
	shift: number;
};

type DragOrigin = {
	pointerY: number;
	scrollTop: number;
};

type ReorderInput = {
	scroller: RefObject<HTMLElement | null>;
	count: number;
	rowHeight: number;
	onMove: (itemId: string, targetIndex: number) => void;
};

const edgePx = 48;
const maximumSpeedPx = 14;

function edgeSpeed(pointerY: number, { top, bottom }: DOMRect): number {
	const intoTop = top + edgePx - pointerY;
	const intoBottom = pointerY - (bottom - edgePx);
	if (intoTop > 0) return -Math.min(1, intoTop / edgePx) * maximumSpeedPx;
	if (intoBottom > 0) return Math.min(1, intoBottom / edgePx) * maximumSpeedPx;
	return 0;
}

export function rowOffset(index: number, drag: QueueDrag | null, rowHeight: number): number {
	const base = index * rowHeight;
	if (!drag) return base;
	if (index === drag.from) return base + drag.shift;
	if (index > drag.from && index <= drag.to) return base - rowHeight;
	if (index < drag.from && index >= drag.to) return base + rowHeight;
	return base;
}

export function useQueueReorder({ scroller, count, rowHeight, onMove }: ReorderInput) {
	const [drag, setDrag] = useState<QueueDrag | null>(null);
	const origin = useRef<DragOrigin>({ pointerY: 0, scrollTop: 0 });
	const pointerY = useRef(0);
	const active = drag !== null;

	useEffect(() => {
		if (!active) return undefined;
		let frame = 0;
		const follow = () => {
			const element = scroller.current;
			if (element) {
				element.scrollTop += edgeSpeed(pointerY.current, element.getBoundingClientRect());
				const travelled = pointerY.current - origin.current.pointerY + element.scrollTop - origin.current.scrollTop;
				setDrag((current) => {
					if (!current) return null;
					const shift = Math.max(-current.from * rowHeight, Math.min((count - 1 - current.from) * rowHeight, travelled));
					return shift === current.shift ? current : { ...current, shift, to: current.from + Math.round(shift / rowHeight) };
				});
			}
			frame = requestAnimationFrame(follow);
		};
		frame = requestAnimationFrame(follow);
		return () => cancelAnimationFrame(frame);
	}, [active, count, rowHeight, scroller]);

	const handleProps = (id: string, index: number) => ({
		onPointerDown: (event: PointerEvent<HTMLElement>) => {
			if (event.button !== 0) return;
			event.currentTarget.setPointerCapture(event.pointerId);
			pointerY.current = event.clientY;
			origin.current = { pointerY: event.clientY, scrollTop: scroller.current?.scrollTop ?? 0 };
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
