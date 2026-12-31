import type { PlayerStore } from '../../stores/player/player-store';

export { currentItemOf } from '../../stores/player/types';

export const isPlayingOf = (state: PlayerStore) => state.status === 'playing' || state.status === 'loading';
