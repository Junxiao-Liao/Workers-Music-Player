import { useEffect } from 'react';

export function holdScreenAwake(): () => void {
	let released = false;
	let sentinel: WakeLockSentinel | null = null;

	const drop = () => {
		void sentinel?.release().catch(() => undefined);
		sentinel = null;
	};

	const acquire = async () => {
		if (document.hidden || !('wakeLock' in navigator) || (sentinel && !sentinel.released)) return;
		try {
			sentinel = await navigator.wakeLock.request('screen');
			if (released || document.hidden) drop();
		} catch {
			sentinel = null;
		}
	};

	const onVisibilityChange = () => {
		if (document.hidden) drop();
		else void acquire();
	};

	document.addEventListener('visibilitychange', onVisibilityChange);
	void acquire();
	return () => {
		released = true;
		document.removeEventListener('visibilitychange', onVisibilityChange);
		drop();
	};
}

export function useScreenWake(active: boolean) {
	useEffect(() => (active ? holdScreenAwake() : undefined), [active]);
}
