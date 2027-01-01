import type { PlayerQueueItem } from './types';

const mixed = <T>(entries: readonly T[]): T[] =>
	entries
		.map((entry) => ({ entry, rank: Math.random() }))
		.sort((left, right) => left.rank - right.rank)
		.map(({ entry }) => entry);

export const withWaitingMixed = (queue: readonly PlayerQueueItem[]): PlayerQueueItem[] => [...queue.slice(0, 1), ...mixed(queue.slice(1))];

export function withWaitingUnmixed(queue: readonly PlayerQueueItem[], earlierOrder: readonly string[]): PlayerQueueItem[] {
	const places = new Map(earlierOrder.map((itemId, place) => [itemId, place]));
	const [current, ...waiting] = queue;
	if (!current) return [];
	const lastHeard = places.has(current.id) ? current : [...waiting].reverse().find((item) => places.has(item.id));
	const heardPlace = lastHeard ? (places.get(lastHeard.id) ?? 0) : 0;
	const turnsAway = ({ id }: PlayerQueueItem) => {
		const place = places.get(id);
		return place === undefined ? places.size : (place - heardPlace - 1 + places.size) % places.size;
	};
	return [current, ...[...waiting].sort((left, right) => turnsAway(left) - turnsAway(right))];
}
