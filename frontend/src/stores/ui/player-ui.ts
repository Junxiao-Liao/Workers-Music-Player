import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type PlayerStage = 'cover' | 'lyrics' | 'queue';

export type PlayerUiStore = {
	fullPlayerOpen: boolean;
	queueOpen: boolean;
	stage: PlayerStage | null;
	openPlayer(stage?: PlayerStage): void;
	setStage(stage: PlayerStage): void;
	setFullPlayerOpen(open: boolean): void;
	setQueueOpen(open: boolean): void;
};

export const usePlayerUiStore = create<PlayerUiStore>()(
	persist(
		(set, get) => ({
			fullPlayerOpen: false,
			queueOpen: false,
			stage: null,
			openPlayer: (stage) => set({ stage: stage ?? get().stage, fullPlayerOpen: true }),
			setStage: (stage) => set({ stage }),
			setFullPlayerOpen: (fullPlayerOpen) => set({ fullPlayerOpen }),
			setQueueOpen: (queueOpen) => set({ queueOpen })
		}),
		{ name: 'workers-music-player-player-view', version: 1, partialize: ({ stage }) => ({ stage }), migrate: () => ({ stage: null }) }
	)
);
