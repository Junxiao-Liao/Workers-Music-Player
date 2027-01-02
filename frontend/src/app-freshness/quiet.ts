import { areFilesWanted } from '../features/upload/files-wanted';
import { useUploadStore } from '../features/upload/upload-store';
import { isLanded } from '../features/upload/upload.type';
import { usePlayerStore } from '../stores/player/player-store';

const writable = 'textarea, input:not([type="file"], [type="checkbox"], [type="radio"], [type="range"], [type="hidden"])';
const openDialog = '[role="dialog"]:not([data-player]), [role="alertdialog"]';

const isPlaying = () => {
	const { status, pendingPlay } = usePlayerStore.getState();
	return pendingPlay || status === 'playing' || status === 'loading';
};

const isUploading = () => areFilesWanted() || !useUploadStore.getState().uploads.every(isLanded);

const isWriting = () =>
	document.querySelector(openDialog) !== null ||
	[...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(writable)].some(({ value }) => value !== '');

export const isQuiet = () => !isPlaying() && !isUploading() && !isWriting();
