export function throttled(run: () => void, gapMs: number) {
	let timer: ReturnType<typeof setTimeout> | undefined;
	let ranAt = 0;
	const now = () => {
		clearTimeout(timer);
		timer = undefined;
		ranAt = Date.now();
		run();
	};
	const soon = () => {
		timer ??= setTimeout(now, Math.max(0, ranAt + gapMs - Date.now()));
	};
	return { now, soon };
}
