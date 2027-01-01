import type { PersistOptions } from 'zustand/middleware';
import { rotatedTo } from './rotation';
import type { PlayerState, PlayerStore } from './types';

type PersistedPlayer = Pick<
	PlayerState,
	'queue' | 'currentItemId' | 'positionMs' | 'durationMs' | 'volume' | 'muted' | 'repeatOne' | 'shuffle' | 'orderBeforeShuffle' | 'autoPlayNext'
>;

type UnversionedPlayer = Omit<PersistedPlayer, 'repeatOne' | 'orderBeforeShuffle'> & { repeatMode: 'off' | 'all' | 'one' };

const fromUnversioned = ({ repeatMode, ...player }: UnversionedPlayer): PersistedPlayer => ({
	...player,
	queue: rotatedTo(player.queue, player.currentItemId),
	repeatOne: repeatMode === 'one',
	shuffle: false,
	orderBeforeShuffle: []
});

export const playerPersistence: PersistOptions<PlayerStore, PersistedPlayer> = {
	name: 'workers-music-player-player',
	version: 1,
	migrate: (persisted, version) => (version === 0 ? fromUnversioned(persisted as UnversionedPlayer) : (persisted as PersistedPlayer)),
	partialize: ({ queue, currentItemId, positionMs, durationMs, volume, muted, repeatOne, shuffle, orderBeforeShuffle, autoPlayNext }) => ({
		queue,
		currentItemId,
		positionMs,
		durationMs,
		volume,
		muted,
		repeatOne,
		shuffle,
		orderBeforeShuffle,
		autoPlayNext
	})
};
