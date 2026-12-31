import { useTranslation } from 'react-i18next';
import { chunk } from '../../chunk-recovery';
import { Deferred } from '../../components/Deferred';
import { showToast } from '../../ui';
import { closeSongDialog, setSongDialogOpen, useSongDialogStore } from './song-dialogs';

const loadAddToPlaylist = chunk(() => import('./AddToPlaylistDialog').then((module) => module.AddToPlaylistDialog));
const loadDeleteSong = chunk(() => import('./DeleteSongDialog').then((module) => module.DeleteSongDialog));

export function SongDialogHost() {
	const { t } = useTranslation();
	const { dialog, open } = useSongDialogStore();
	if (!dialog) return null;
	const shared = { open, onOpenChange: setSongDialogOpen };
	const onFailed = () => {
		closeSongDialog();
		showToast(t('state_error'), { tone: 'error' });
	};
	return dialog.kind === 'playlist' ? (
		<Deferred load={loadAddToPlaylist} props={{ songs: dialog.songs, ...shared }} onFailed={onFailed} />
	) : (
		<Deferred key={dialog.song.id} load={loadDeleteSong} props={{ song: dialog.song, ...shared }} onFailed={onFailed} />
	);
}
