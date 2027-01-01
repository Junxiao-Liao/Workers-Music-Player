import { configurePlaybackAudioSession } from './audio-session';
import { clearNowPlaying } from './media-session';
import { prepareAudioStream, preparedAudioStreamUrl } from './prepared-audio';
import { currentItemOf, type PlayerAccess, type PlayerQueueItem } from './types';
import type { UpNext } from './up-next';

const seekToleranceMs = 1_000;
const progressedMs = 250;

export type AudioEngine = ReturnType<typeof createAudioEngine>;

const directStreamUrl = (trackId: string) => `/api/tracks/${trackId}/stream`;

export function createAudioEngine({ getState, setState }: PlayerAccess, upNext: UpNext) {
	let element: HTMLAudioElement | null = null;
	let intendedSeekMs: number | null = null;
	let progressed = false;

	function resetSourceProgress() {
		progressed = false;
		intendedSeekMs = null;
	}

	function seekElement(positionMs: number) {
		if (!element) return;
		intendedSeekMs = positionMs;
		element.currentTime = positionMs / 1_000;
	}

	function start() {
		if (!element) return;
		configurePlaybackAudioSession();
		setState({ pendingPlay: true });
		void element
			.play()
			.then(() => setState({ pendingPlay: false }))
			.catch((error: unknown) => {
				setState({ pendingPlay: true, lastError: error instanceof Error ? error.message : 'Playback was blocked.' });
			});
	}

	function applySource(item: PlayerQueueItem, sourceUrl: string, autoplay: boolean) {
		if (!element) return;
		if (element.dataset.sourceUrl !== sourceUrl || element.dataset.trackId !== item.track.id) {
			element.pause();
			element.dataset.trackId = item.track.id;
			element.dataset.sourceUrl = sourceUrl;
			element.src = sourceUrl;
			element.load();
			resetSourceProgress();
			setState({ positionMs: getState().pendingSeekMs ?? 0, durationMs: item.track.durationMs ?? 0 });
		}
		if (autoplay) start();
	}

	function stop() {
		if (!element) return;
		element.pause();
		element.removeAttribute('src');
		element.removeAttribute('data-track-id');
		element.removeAttribute('data-source-url');
		resetSourceProgress();
		clearNowPlaying();
	}

	function applyOutput(target: HTMLAudioElement) {
		target.loop = true;
		target.preload = 'auto';
		target.volume = getState().volume;
		target.muted = getState().muted;
	}

	function loadCurrent(autoplay: boolean) {
		if (!element) return;
		const item = currentItemOf(getState());
		if (!item) {
			stop();
			return;
		}
		applyOutput(element);
		if (element.dataset.trackId !== item.track.id) {
			applySource(item, preparedAudioStreamUrl(item.track) ?? directStreamUrl(item.track.id), autoplay);
			prepareAudioStream(item.track);
		} else if (autoplay) {
			start();
		}
		if (autoplay) upNext.prepare();
	}

	function restoreCurrent() {
		const { positionMs } = getState();
		if (positionMs > 0 && element && element.readyState > HTMLMediaElement.HAVE_NOTHING && element.dataset.trackId === currentItemOf(getState())?.track.id) {
			seekElement(positionMs);
			return;
		}
		setState({ pendingSeekMs: positionMs > 0 ? positionMs : null });
		loadCurrent(false);
	}

	return {
		element: () => element,
		start,
		stop,
		loadCurrent,
		restoreCurrent,
		seekElement,
		attach: (next: HTMLAudioElement) => {
			element = next;
			applyOutput(next);
			configurePlaybackAudioSession();
			return () => {
				element = null;
			};
		},
		playCurrent: () => {
			const item = currentItemOf(getState());
			if (element?.dataset.trackId !== item?.track.id) loadCurrent(true);
			else start();
		},
		reloadCurrent: (autoplay: boolean) => {
			if (!element) return;
			delete element.dataset.trackId;
			delete element.dataset.sourceUrl;
			loadCurrent(autoplay);
		},
		rewindAndPause: () => {
			element?.pause();
			seekElement(0);
		},
		noteProgress: (positionMs: number) => {
			if (positionMs > progressedMs) progressed = true;
		},
		hasProgressed: () => progressed,
		consumeIntendedSeek: (positionMs: number) => {
			if (intendedSeekMs === null || Math.abs(positionMs - intendedSeekMs) > seekToleranceMs) return false;
			intendedSeekMs = null;
			return true;
		}
	};
}
