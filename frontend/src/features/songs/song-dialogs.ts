import { create } from 'zustand';
import type { TrackDto } from '../../api/client';
import type { ChosenFiles } from '../upload/chosen-files';

export type SongDialog = { kind: 'library'; songs: readonly TrackDto[] } | { kind: 'upload'; chosen: ChosenFiles };

type SongDialogStore = {
	dialog: SongDialog | null;
	opening: number;
	open: boolean;
};

export const useSongDialogStore = create<SongDialogStore>()(() => ({ dialog: null, opening: 0, open: false }));

export function openSongDialog(dialog: SongDialog) {
	useSongDialogStore.setState(({ opening }) => ({ dialog, opening: opening + 1, open: true }));
}

export function setSongDialogOpen(open: boolean) {
	useSongDialogStore.setState({ open });
}

export function closeSongDialog() {
	useSongDialogStore.setState({ dialog: null, open: false });
}
