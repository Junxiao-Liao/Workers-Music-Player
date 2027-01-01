import { create } from 'zustand';

export type PlayerUiStore = {
	queueOpen: boolean;
	setQueueOpen(open: boolean): void;
};

export const usePlayerUiStore = create<PlayerUiStore>()((set) => ({
	queueOpen: false,
	setQueueOpen: (queueOpen) => set({ queueOpen })
}));

window.localStorage.removeItem('workers-music-player-player-view');
