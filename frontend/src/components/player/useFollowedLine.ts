import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const prefersStillness = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useFollowedLine(activeIndex: number) {
	const scroller = useRef<HTMLDivElement>(null);
	const settled = useRef(false);
	const [following, setFollowing] = useState(true);
	const [lineVisible, setLineVisible] = useState(true);

	const currentLine = useCallback(
		() => scroller.current?.querySelector<HTMLElement>(`[data-line="${Math.max(0, activeIndex)}"]`) ?? null,
		[activeIndex]
	);

	const centre = useCallback(
		(behavior: ScrollBehavior) => {
			const container = scroller.current;
			const line = currentLine();
			if (!container || !line) return;
			container.scrollTo({ top: line.offsetTop - (container.clientHeight - line.offsetHeight) / 2, behavior: prefersStillness() ? 'instant' : behavior });
		},
		[currentLine]
	);

	useLayoutEffect(() => {
		if (!following) return;
		centre(settled.current ? 'smooth' : 'instant');
		settled.current = true;
	}, [centre, following]);

	useEffect(() => {
		const container = scroller.current;
		if (!container || !following) return undefined;
		let height = container.clientHeight;
		const observer = new ResizeObserver(() => {
			if (container.clientHeight === height) return;
			height = container.clientHeight;
			centre('instant');
		});
		observer.observe(container);
		return () => observer.disconnect();
	}, [centre, following]);

	useEffect(() => {
		const line = currentLine();
		if (!line || following) return undefined;
		const observer = new IntersectionObserver(([entry]) => setLineVisible(entry?.isIntersecting ?? true), { root: scroller.current, threshold: 0.5 });
		observer.observe(line);
		return () => observer.disconnect();
	}, [currentLine, following]);

	return {
		scroller,
		lineAway: !following && !lineVisible,
		pauseFollowing: useCallback(() => setFollowing(false), []),
		resumeFollowing: useCallback(() => {
			setFollowing(true);
			setLineVisible(true);
		}, [])
	};
}
