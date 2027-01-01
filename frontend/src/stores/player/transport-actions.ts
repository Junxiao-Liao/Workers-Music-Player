import type { AudioEngine } from './audio-engine';
import { configurePlaybackAudioSession } from './audio-session';
import type { NowPlaying } from './now-playing';
import type { ServerSync } from './server-sync';
import { withWaitingMixed, withWaitingUnmixed } from './shuffled-order';
import type { TelemetryController } from './telemetry';
import type { QueueDirection, TrackHandoff } from './track-handoff';
import { currentItemOf, type PlayerAccess, type TransportActions } from './types';
import type { UpNext } from './up-next';

const restartThresholdSeconds = 3;

type TransportParts = {
	engine: AudioEngine;
	handoff: TrackHandoff;
	nowPlaying: NowPlaying;
	upNext: UpNext;
	sync: ServerSync;
	telemetry: TelemetryController;
};

export function createTransportActions(
	{ getState, setState }: PlayerAccess,
	{ engine, handoff, nowPlaying, upNext, sync, telemetry }: TransportParts
): TransportActions {
	const skip = (direction: QueueDirection) => {
		sync.takeLocalControl();
		handoff.advance(direction);
	};

	return {
		play: () => {
			if (!currentItemOf(getState())) return;
			sync.takeLocalControl();
			configurePlaybackAudioSession();
			upNext.prepare();
			engine.playCurrent();
		},

		pause: () => {
			engine.element()?.pause();
		},

		togglePlay: () => {
			if (getState().status === 'playing') getState().pause();
			else getState().play();
		},

		resumeAt: (positionMs) => {
			const element = engine.element();
			if (element && element.readyState > HTMLMediaElement.HAVE_NOTHING) getState().seek(positionMs);
			else setState({ positionMs, pendingSeekMs: positionMs });
			getState().play();
		},

		next: () => skip(1),

		previous: () => {
			if ((engine.element()?.currentTime ?? 0) > restartThresholdSeconds) getState().seek(0);
			else skip(-1);
		},

		seek: (positionMs) => {
			const element = engine.element();
			if (!element) return;
			const item = currentItemOf(getState());
			if (item && !element.paused) {
				telemetry.bufferEvent(item.track, 'progress', element.currentTime * 1_000);
				void telemetry.flush();
			}
			const targetMs = Math.max(0, positionMs);
			engine.seekElement(targetMs);
			setState({ positionMs: targetMs, pendingSeekMs: element.readyState > HTMLMediaElement.HAVE_NOTHING ? null : targetMs });
			nowPlaying.showCard();
			nowPlaying.showPosition();
		},

		setVolume: (volume) => {
			const normalized = Math.max(0, Math.min(1, volume));
			const muted = normalized === 0;
			setState({ volume: normalized, muted });
			const element = engine.element();
			if (!element) return;
			element.volume = normalized;
			element.muted = muted;
		},

		toggleMute: () => {
			const muted = !getState().muted;
			setState({ muted });
			const element = engine.element();
			if (element) element.muted = muted;
		},

		toggleRepeatOne: () => {
			setState({ repeatOne: !getState().repeatOne });
			upNext.refresh();
		},

		toggleShuffle: () => {
			sync.takeLocalControl();
			const { queue, shuffle, orderBeforeShuffle } = getState();
			setState(
				shuffle
					? { shuffle: false, queue: withWaitingUnmixed(queue, orderBeforeShuffle), orderBeforeShuffle: [] }
					: { shuffle: true, queue: withWaitingMixed(queue), orderBeforeShuffle: queue.map((item) => item.id) }
			);
			upNext.refresh();
			sync.schedule();
		},

		setAutoPlayNext: (autoPlayNext) => {
			setState({ autoPlayNext });
			upNext.refresh();
		}
	};
}
