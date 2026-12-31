import type { RefObject } from 'react';

export type Scroller = {
	scrolled: () => number;
	scrollBy: (distance: number) => void;
	bounds: () => { top: number; bottom: number };
};

export const elementScroller = (element: RefObject<HTMLElement | null>): Scroller => ({
	scrolled: () => element.current?.scrollTop ?? 0,
	scrollBy: (distance) => {
		if (element.current && distance !== 0) element.current.scrollTop += distance;
	},
	bounds: () => element.current?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight }
});

export const windowScroller = (covered: { top: number; bottom: number }): Scroller => ({
	scrolled: () => window.scrollY,
	scrollBy: (distance) => {
		if (distance !== 0) window.scrollBy(0, distance);
	},
	bounds: () => ({ top: covered.top, bottom: window.innerHeight - covered.bottom })
});
