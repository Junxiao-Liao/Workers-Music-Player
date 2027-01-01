import { useCallback, useSyncExternalStore } from 'react';
import { activeCueIndex, type LyricCue } from '../../domain/lyrics';
import { playbackClock } from '../../stores/player/playback-clock';

function followCues(cues: readonly LyricCue[], notify: () => void) {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const wake = () => {
		clearTimeout(timer);
		if (document.hidden) return;
		notify();
		if (!playbackClock.advancing()) return;
		const positionMs = playbackClock.positionMs();
		const next = cues[activeCueIndex(cues, positionMs) + 1];
		if (next) timer = setTimeout(wake, (next.timeMs - positionMs) / playbackClock.rate());
	};
	const unsubscribe = playbackClock.subscribe(wake);
	document.addEventListener('visibilitychange', wake);
	wake();
	return () => {
		clearTimeout(timer);
		unsubscribe();
		document.removeEventListener('visibilitychange', wake);
	};
}

export function useActiveCue(cues: readonly LyricCue[]): number {
	return useSyncExternalStore(
		useCallback((notify) => followCues(cues, notify), [cues]),
		() => activeCueIndex(cues, playbackClock.positionMs())
	);
}
