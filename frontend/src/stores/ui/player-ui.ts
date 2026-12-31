import { create } from 'zustand';

export type PlayerStage = 'cover' | 'lyrics' | 'queue';

export type PlayerUiStore = {
	fullPlayerOpen: boolean;
	queueOpen: boolean;
	stage: PlayerStage;
	openPlayer(stage: PlayerStage): void;
	setStage(stage: PlayerStage): void;
	setFullPlayerOpen(open: boolean): void;
	setQueueOpen(open: boolean): void;
};

export const usePlayerUiStore = create<PlayerUiStore>()((set) => ({
	fullPlayerOpen: false,
	queueOpen: false,
	stage: 'cover',
	openPlayer: (stage) => set({ stage, fullPlayerOpen: true }),
	setStage: (stage) => set({ stage }),
	setFullPlayerOpen: (fullPlayerOpen) => set({ fullPlayerOpen }),
	setQueueOpen: (queueOpen) => set({ queueOpen })
}));
