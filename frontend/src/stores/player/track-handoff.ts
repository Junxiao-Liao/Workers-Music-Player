import type { AudioEngine } from './audio-engine';
import { setMediaPlaybackState } from './media-session';
import type { ServerSync } from './server-sync';
import type { TelemetryController } from './telemetry';
import { currentItemOf, type PlayerAccess } from './types';
import type { QueueDirection, UpNext } from './up-next';

export type TrackHandoff = ReturnType<typeof createTrackHandoff>;

type HandoffParts = { engine: AudioEngine; upNext: UpNext; sync: ServerSync; telemetry: TelemetryController };

export function createTrackHandoff({ getState, setState }: PlayerAccess, { engine, upNext, sync, telemetry }: HandoffParts) {
	const retriedTracks = new Set<string>();
	let wrapping = false;

	function finishAtEnd() {
		engine.rewindAndPause();
		setState({ status: 'paused', positionMs: 0, pendingPlay: false });
		setMediaPlaybackState('paused');
	}

	function advance(direction: QueueDirection, userInitiated: boolean, ended = false) {
		const { repeatMode, queue } = getState();
		if (repeatMode === 'one' && ended) {
			engine.seekElement(0);
			engine.start();
			return;
		}
		const index = upNext.peekIndex(direction, userInitiated || repeatMode === 'all');
		if (index < 0) {
			finishAtEnd();
			return;
		}
		const item = queue[index];
		if (!item) return;
		setState({
			currentItemId: item.id,
			status: 'loading',
			positionMs: 0,
			durationMs: item.track.durationMs ?? 0,
			pendingPlay: true,
			pendingSeekMs: null,
			lastError: null
		});
		engine.loadCurrent(true);
		sync.schedule();
	}

	function reportEnded() {
		const item = currentItemOf(getState());
		if (!item) return;
		telemetry.bufferEvent(item.track, 'ended', item.track.durationMs ?? (engine.element()?.currentTime ?? 0) * 1_000);
		void telemetry.flush();
	}

	function advanceAfterEnd() {
		if (getState().autoPlayNext) advance(1, false, true);
		else finishAtEnd();
	}

	return {
		advance,
		handleLoopWrap: () => {
			if (wrapping) return;
			reportEnded();
			if (getState().repeatMode === 'one') return;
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
			advanceAfterEnd();
		},
		handleError: () => {
			const item = currentItemOf(getState());
			if (!item) return;
			if (!retriedTracks.has(item.track.id)) {
				retriedTracks.add(item.track.id);
				engine.reloadCurrent(true);
				return;
			}
			retriedTracks.delete(item.track.id);
			setState({ lastError: 'The stream could not be loaded. Skipping this track.' });
			advance(1, false, true);
		}
	};
}
