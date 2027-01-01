import type { AudioEngine } from './audio-engine';
import { subscribeLockScreenLyrics } from './lock-screen-lyrics';
import { installMediaActions, setMediaPlaybackState } from './media-session';
import type { NowPlaying } from './now-playing';
import { playbackClock } from './playback-clock';
import { useSongLyricsStore } from './song-lyrics';
import type { TelemetryController } from './telemetry';
import type { TrackHandoff } from './track-handoff';
import { currentItemOf, type PlayerAccess } from './types';
import type { UpNext } from './up-next';

const flushIntervalMs = 15_000;
const wrapWindowMs = 1_500;
const wrapWindowShare = 0.2;

type AttachmentParts = {
	engine: AudioEngine;
	handoff: TrackHandoff;
	nowPlaying: NowPlaying;
	upNext: UpNext;
	telemetry: TelemetryController;
};

type AudioHandlers = Partial<Record<keyof HTMLMediaElementEventMap, () => void>>;

const durationMsOf = ({ duration }: HTMLAudioElement) => (Number.isFinite(duration) ? duration * 1_000 : 0);

function listen(element: HTMLAudioElement, handlers: AudioHandlers) {
	const entries = Object.entries(handlers);
	entries.forEach(([event, handler]) => element.addEventListener(event, handler));
	return () => entries.forEach(([event, handler]) => element.removeEventListener(event, handler));
}

export function createAudioAttachment({ getState, setState }: PlayerAccess, { engine, handoff, nowPlaying, upNext, telemetry }: AttachmentParts) {
	const installActions = () =>
		installMediaActions({
			play: () => getState().play(),
			pause: () => getState().pause(),
			previous: () => getState().previous(),
			next: () => getState().next(),
			seek: (positionMs) => getState().seek(positionMs)
		});

	const handlersFor = (element: HTMLAudioElement): AudioHandlers => {
		const onDurationChange = () => {
			const durationMs = durationMsOf(element);
			const { pendingSeekMs } = getState();
			if (pendingSeekMs !== null && durationMs > 0) {
				engine.seekElement(Math.min(pendingSeekMs, durationMs));
				setState({ positionMs: pendingSeekMs, pendingSeekMs: null });
			}
			setState({ durationMs });
			nowPlaying.showCard();
			nowPlaying.showPosition();
		};

		return {
			play: () => {
				const item = currentItemOf(getState());
				if (item) telemetry.bufferEvent(item.track, 'play', element.currentTime * 1_000);
				setState({ status: 'playing', pendingPlay: false, lastError: null });
				setMediaPlaybackState('playing');
				upNext.prepare();
			},
			playing: () => {
				handoff.notePlaying();
				installActions();
				nowPlaying.showCard();
				nowPlaying.showPosition();
			},
			pause: () => {
				const item = currentItemOf(getState());
				if (item) {
					telemetry.bufferEvent(item.track, 'progress', element.currentTime * 1_000);
					void telemetry.flush();
				}
				setState({ status: 'paused' });
				setMediaPlaybackState('paused');
				nowPlaying.showCard();
				nowPlaying.showPosition();
			},
			timeupdate: () => {
				const positionMs = element.currentTime * 1_000;
				engine.noteProgress(positionMs);
				setState({ positionMs });
				nowPlaying.showCard();
			},
			seeking: () => {
				const positionMs = element.currentTime * 1_000;
				if (engine.consumeIntendedSeek(positionMs)) return;
				const durationMs = durationMsOf(element);
				const nearStart = positionMs <= Math.min(wrapWindowMs, durationMs * wrapWindowShare);
				if (element.loop && !element.paused && engine.hasProgressed() && durationMs > 0 && nearStart) handoff.handleLoopWrap();
			},
			seeked: () => {
				nowPlaying.showCard();
				nowPlaying.showPosition();
			},
			ratechange: nowPlaying.showPosition,
			durationchange: onDurationChange,
			loadedmetadata: onDurationChange,
			ended: handoff.handleEnded,
			error: handoff.handleError,
			canplay: () => {
				if (getState().pendingPlay) engine.start();
			}
		};
	};

	return (element: HTMLAudioElement) => {
		const onVisibilityChange = () => {
			if (document.visibilityState === 'hidden') telemetry.beacon();
			else if (getState().pendingPlay) engine.start();
		};
		const onPageHide = () => telemetry.beacon();
		const refreshCard = () => {
			if (!playbackClock.paused()) nowPlaying.showCard();
		};

		const releases = [
			playbackClock.attach(element),
			engine.attach(element),
			listen(element, handlersFor(element)),
			subscribeLockScreenLyrics(refreshCard),
			useSongLyricsStore.subscribe(refreshCard)
		];
		document.addEventListener('visibilitychange', onVisibilityChange);
		window.addEventListener('pagehide', onPageHide);
		const flushTimer = setInterval(() => {
			if (!element.paused) void telemetry.flush();
		}, flushIntervalMs);

		installActions();
		engine.restoreCurrent();

		return () => {
			releases.forEach((release) => release());
			document.removeEventListener('visibilitychange', onVisibilityChange);
			window.removeEventListener('pagehide', onPageHide);
			clearInterval(flushTimer);
		};
	};
}
