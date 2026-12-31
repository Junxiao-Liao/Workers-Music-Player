type Listener = () => void;

const clockEvents = ['timeupdate', 'seeking', 'seeked', 'play', 'playing', 'pause', 'waiting', 'ratechange', 'loadedmetadata', 'emptied'] as const;

const listeners = new Set<Listener>();
let audio: HTMLAudioElement | null = null;

const notify = () => listeners.forEach((listener) => listener());

export const playbackClock = {
	positionMs: () => (audio?.currentTime ?? 0) * 1_000,
	rate: () => audio?.playbackRate ?? 1,
	paused: () => audio?.paused ?? true,
	advancing: () => audio !== null && !audio.paused && !audio.seeking && audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA,
	subscribe: (listener: Listener) => {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	},
	attach: (element: HTMLAudioElement) => {
		audio = element;
		clockEvents.forEach((event) => element.addEventListener(event, notify));
		return () => {
			clockEvents.forEach((event) => element.removeEventListener(event, notify));
			audio = null;
		};
	}
};
