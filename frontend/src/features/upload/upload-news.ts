import { openPage } from '../../components/player/open-page';
import { holdScreenAwake } from '../../components/player/useScreenWake';
import { translate } from '../../i18n';
import { refreshSongViews } from '../../queries/trackMutations';
import { usePlayerStore } from '../../stores/player/player-store';
import { showToast } from '../../ui';
import { throttled } from './throttled';
import { uploadsHere, useUploadStore } from './upload-store';
import { addedSongs, isFailed, isLanded, isUnderway, type Upload } from './upload.type';

const refresh = throttled(refreshSongViews, 5_000);

let stripShown = false;
let releaseScreen: (() => void) | null = null;

export function showStrip(): () => void {
	stripShown = true;
	return () => {
		stripShown = false;
	};
}

const keepScreenAwake = (adding: boolean) => {
	if (adding) {
		releaseScreen ??= holdScreenAwake();
		return;
	}
	releaseScreen?.();
	releaseScreen = null;
};

const announceEnd = (uploads: readonly Upload[]) => {
	const failed = uploads.filter(isFailed).length;
	const added = addedSongs(uploads);
	if (failed > 0) {
		const view = { label: translate('action_view'), onAction: () => openPage('/library') };
		showToast(translate('upload_some_failed', { count: failed }), { tone: 'error', action: view });
	} else if (added.length > 0) {
		const play = { label: translate('upload_play_now'), onAction: () => usePlayerStore.getState().playTracks(added) };
		showToast(translate('upload_finished', { count: added.length }), { action: play });
	}
};

const landedCount = (uploads: readonly Upload[]) => uploads.filter(isLanded).length;

export const followUploadNews = () =>
	void useUploadStore.subscribe((state, previous) => {
		const [uploads, earlier] = [uploadsHere(state), uploadsHere(previous)];
		const adding = uploads.some(isUnderway);
		keepScreenAwake(adding);
		if (state.libraryId !== previous.libraryId) return;
		const ended = !adding && earlier.some(isUnderway);
		if (ended) {
			refresh.now();
			if (!stripShown) announceEnd(uploads);
		} else if (landedCount(uploads) > landedCount(earlier)) refresh.soon();
	});
