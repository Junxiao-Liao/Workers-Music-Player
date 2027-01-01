import type { TrackDto } from '../../api/client';

export type PlayerQueueItem = {
	id: string;
	track: TrackDto;
	addedAt: string;
};

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export type PlayerState = {
	queue: PlayerQueueItem[];
	currentItemId: string | null;
	status: PlayerStatus;
	positionMs: number;
	durationMs: number;
	volume: number;
	muted: boolean;
	repeatOne: boolean;
	shuffle: boolean;
	orderBeforeShuffle: readonly string[];
	autoPlayNext: boolean;
	pendingPlay: boolean;
	pendingSeekMs: number | null;
	lastError: string | null;
};

export type QueueActions = {
	playTracks(tracks: TrackDto[], startIndex?: number, startPositionMs?: number): void;
	setQueue(tracks: TrackDto[], startIndex?: number, autoplay?: boolean, startPositionMs?: number): void;
	enqueueTracks(tracks: TrackDto[], position?: 'next' | 'end'): void;
	playItem(itemId: string): void;
	removeItem(itemId: string): void;
	removeTracks(trackIds: readonly string[]): void;
	restoreItems(before: readonly PlayerQueueItem[], removed: readonly PlayerQueueItem[]): void;
	restoreQueue(queue: PlayerQueueItem[], positionMs: number, autoplay: boolean): void;
	amendTrack(trackId: string, changes: Partial<TrackDto>): void;
	moveItem(itemId: string, targetIndex: number): void;
	clearQueue(): void;
	hydrateQueue(queue: PlayerQueueItem[], currentItemId: string | null, savedPositionMs: number): void;
};

export type TransportActions = {
	play(): void;
	pause(): void;
	togglePlay(): void;
	resumeAt(positionMs: number): void;
	next(): void;
	previous(): void;
	seek(positionMs: number): void;
	setVolume(volume: number): void;
	toggleMute(): void;
	toggleRepeatOne(): void;
	toggleShuffle(): void;
	setAutoPlayNext(autoPlayNext: boolean): void;
};

export type PlayerStore = PlayerState & QueueActions & TransportActions;

export type PlayerAccess = {
	getState(): PlayerStore;
	setState(changes: Partial<PlayerState>): void;
};

export const currentItemOf = ({ queue, currentItemId }: Pick<PlayerState, 'queue' | 'currentItemId'>): PlayerQueueItem | null =>
	queue.find((item) => item.id === currentItemId) ?? null;
