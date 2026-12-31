import type { PlayerStore } from '../../stores/player/player-store';

export const currentItemOf = (state: PlayerStore) => state.queue.find((item) => item.id === state.currentItemId) ?? null;

export const isPlayingOf = (state: PlayerStore) => state.status === 'playing' || state.status === 'loading';
