import { chunk } from '../../chunk-recovery';
import { useTranslation } from '../../i18n/useTranslation';
import { Deferred, showToast } from '../../ui';
import { closeSongDialog, setSongDialogOpen, useSongDialogStore } from './song-dialogs';

const loadAddToPlaylist = chunk(() => import('./AddToPlaylistDialog').then((module) => module.AddToPlaylistDialog));

export function SongDialogHost() {
	const { t } = useTranslation();
	const { dialog, open } = useSongDialogStore();
	if (!dialog) return null;
	const onFailed = () => {
		closeSongDialog();
		showToast(t('state_error'), { tone: 'error' });
	};
	return <Deferred load={loadAddToPlaylist} props={{ songs: dialog.songs, open, onOpenChange: setSongDialogOpen }} onFailed={onFailed} />;
}
