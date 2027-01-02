import { router } from '../router';

const pageSettlesMs = 300;

export function onReturn(arrive: (awayMs: number) => void) {
	let leftAt = Date.now();
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) leftAt = Date.now();
		else arrive(Date.now() - leftAt);
	});
}

export function onNewPage(arrive: () => void) {
	let shown = router.state.location.pathname;
	router.subscribe(({ location: { pathname } }) => {
		if (pathname === shown) return;
		shown = pathname;
		window.setTimeout(arrive, pageSettlesMs);
	});
}
