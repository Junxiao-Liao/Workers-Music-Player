import { reloadLatestOnce } from '../../app-update';
import { isConverterMissing } from '../../audio-conversion/worker-asset';
import { usePlayerStore } from '../../stores/player/player-store';
import { areFilesWanted } from './files-wanted';
import { useUploadStore } from './upload-store';

const isBusy = () => {
	const { status } = usePlayerStore.getState();
	return areFilesWanted() || status === 'playing' || status === 'loading' || useUploadStore.getState().uploads.length > 0;
};

async function refreshOutdatedApp(signal: AbortSignal): Promise<void> {
	const isWelcome = () => !signal.aborted && !isBusy();
	if (isWelcome() && (await isConverterMissing())) await reloadLatestOnce(isWelcome);
}

export function refreshUntouchedApp(): () => void {
	const controller = new AbortController();
	const { signal } = controller;
	const keep = () => controller.abort();
	window.addEventListener('pointerdown', keep, { capture: true, signal });
	window.addEventListener('keydown', keep, { capture: true, signal });
	void refreshOutdatedApp(signal);
	return keep;
}
