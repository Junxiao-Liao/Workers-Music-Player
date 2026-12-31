import { useEffect, useRef } from 'react';

const holdMs = 4_000;

const prefersStillness = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useFollowedLine(activeIndex: number) {
	const scroller = useRef<HTMLDivElement>(null);
	const heldUntil = useRef(0);
	const settled = useRef(false);

	useEffect(() => {
		const container = scroller.current;
		const line = container?.querySelector<HTMLElement>(`[data-line="${activeIndex}"]`);
		if (!container || !line || Date.now() < heldUntil.current) return;
		container.scrollTo({
			top: line.offsetTop - (container.clientHeight - line.offsetHeight) / 2,
			behavior: settled.current && !prefersStillness() ? 'smooth' : 'instant'
		});
		settled.current = true;
	}, [activeIndex]);

	return {
		scroller,
		holdFollowing: () => {
			heldUntil.current = Date.now() + holdMs;
		},
		resumeFollowing: () => {
			heldUntil.current = 0;
		}
	};
}
