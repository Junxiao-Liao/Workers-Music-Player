import { chunk } from '../../chunk-recovery';
import { useTranslation } from '../../i18n/useTranslation';
import { Deferred, showToast } from '../../ui';
import { closeSongDialog, setSongDialogOpen, useSongDialogStore } from './song-dialogs';

const loadAddToLibrary = chunk(() => import('../libraries/AddToLibraryDialog').then((module) => module.AddToLibraryDialog));
const loadChooseUploadLibrary = chunk(() => import('../upload/ChooseUploadLibraryDialog').then((module) => module.ChooseUploadLibraryDialog));

export function SongDialogHost() {
	const { t } = useTranslation();
	const { dialog, opening, open } = useSongDialogStore();
	if (!dialog) return null;
	const onFailed = () => {
		closeSongDialog();
		showToast(t('state_error'), { tone: 'error' });
	};
	const visibility = { open, onOpenChange: setSongDialogOpen };
	return dialog.kind === 'library' ? (
		<Deferred key={opening} load={loadAddToLibrary} props={{ songs: dialog.songs, ...visibility }} onFailed={onFailed} />
	) : (
		<Deferred key={opening} load={loadChooseUploadLibrary} props={{ chosen: dialog.chosen, ...visibility }} onFailed={onFailed} />
	);
}
