import { create } from 'zustand';
import type { TrackDto } from '../../api/client';

export type SongDialog = { kind: 'playlist'; songs: readonly TrackDto[] } | { kind: 'delete'; song: TrackDto };

type SongDialogStore = {
	dialog: SongDialog | null;
	open: boolean;
};

export const useSongDialogStore = create<SongDialogStore>()(() => ({ dialog: null, open: false }));

export function openSongDialog(dialog: SongDialog) {
	useSongDialogStore.setState({ dialog, open: true });
}

export function setSongDialogOpen(open: boolean) {
	useSongDialogStore.setState({ open });
}

export function closeSongDialog() {
	useSongDialogStore.setState({ dialog: null, open: false });
}
