import { reloadLatestOnce } from '../../app-update';
import { isConverterMissing } from '../../audio-conversion/worker-asset';
import { usePlayerStore } from '../../stores/player/player-store';
import { areFilesWanted } from './files-wanted';
import { useUploadStore } from './upload-store';

const isBusy = () => {
	const { status } = usePlayerStore.getState();
	return areFilesWanted() || status === 'playing' || status === 'loading' || useUploadStore.getState().uploads.length > 0;
};

export async function refreshOutdatedApp(): Promise<void> {
	if (!isBusy() && (await isConverterMissing())) await reloadLatestOnce(() => !isBusy());
}
