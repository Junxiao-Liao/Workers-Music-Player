import type { AudioEngine } from './audio-engine';
import { createFailedSongs } from './failed-songs';
import { setMediaPlaybackState } from './media-session';
import { rotated } from './rotation';
import type { SongStart } from './song-start';
import type { TelemetryController } from './telemetry';
import { currentItemOf, type PlayerAccess } from './types';

export type TrackHandoff = ReturnType<typeof createTrackHandoff>;
export type QueueDirection = 1 | -1;

type HandoffParts = { engine: AudioEngine; startWith: SongStart; telemetry: TelemetryController };

const unplayable = 'The stream could not be loaded.';

export function createTrackHandoff({ getState, setState }: PlayerAccess, { engine, startWith, telemetry }: HandoffParts) {
	const retriedTracks = new Set<string>();
	const failedSongs = createFailedSongs();
	let wrapping = false;

	const advance = (direction: QueueDirection) => startWith(rotated(getState().queue, direction), { autoplay: true });

	const staysOnSong = () => {
		const { repeatOne, autoPlayNext, queue } = getState();
		return repeatOne || (autoPlayNext && queue.length === 1);
	};

	function finishAtEnd() {
		engine.rewindAndPause();
		setState({ status: 'paused', positionMs: 0, pendingPlay: false });
		setMediaPlaybackState('paused');
	}

	function reportEnded() {
		const item = currentItemOf(getState());
		if (!item) return;
		telemetry.bufferEvent(item.track, 'ended', item.track.durationMs ?? (engine.element()?.currentTime ?? 0) * 1_000);
		void telemetry.flush();
	}

	function advanceAfterEnd() {
		if (getState().autoPlayNext) advance(1);
		else finishAtEnd();
	}

	return {
		advance,
		notePlaying: failedSongs.forget,
		handleLoopWrap: () => {
			if (wrapping) return;
			reportEnded();
			if (staysOnSong()) return;
			wrapping = true;
			try {
				advanceAfterEnd();
			} finally {
				wrapping = false;
			}
		},
		handleEnded: () => {
			if (!currentItemOf(getState())) return;
			reportEnded();
			if (staysOnSong()) {
				engine.seekElement(0);
				engine.start();
				return;
			}
			advanceAfterEnd();
		},
		handleError: () => {
			const item = currentItemOf(getState());
			if (!item) return;
			if (!retriedTracks.has(item.track.id)) {
				retriedTracks.add(item.track.id);
				engine.loadCurrent(true);
				return;
			}
			retriedTracks.delete(item.track.id);
			failedSongs.add(item);
			if (failedSongs.includeAll(getState().queue)) {
				failedSongs.forget();
				finishAtEnd();
			} else {
				advance(1);
			}
			setState({ lastError: unplayable });
		}
	};
}
