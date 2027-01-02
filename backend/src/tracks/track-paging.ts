import { asc, desc, sql, type SQL } from 'drizzle-orm';
import type { Id } from '../shared/shared.type';
import { tenants } from '../tenants/tenants.orm';
import { toUnixTimestampSeconds } from '../shared/time';
import type { TrackSort } from './tracks.dto';
import { albumSortKey, durationSortKey, tracks, type TrackRow } from './tracks.orm';

export type TrackSortKey = string | number;

export type TrackPosition = {
	key: TrackSortKey;
	id: Id<'track'>;
};

type SortField = TrackSort extends `${infer Field}:${string}` ? Field : never;
type SortDirection = 'asc' | 'desc';
type SortableTrack = Pick<TrackRow, 'id' | 'createdAt' | 'titleKey' | 'artistKey' | 'album' | 'durationMs'> & { libraryName: string };

type SortDefinition = {
	expression: SQL;
	keyOf: (track: SortableTrack) => TrackSortKey;
	accepts: (key: unknown) => key is TrackSortKey;
};

const isText = (key: unknown): key is string => typeof key === 'string';
const isInteger = (key: unknown): key is number => Number.isInteger(key);

const sortDefinitions: Record<SortField, SortDefinition> = {
	createdAt: {
		expression: sql`${tracks.createdAt}`,
		keyOf: (track) => toUnixTimestampSeconds(track.createdAt),
		accepts: isInteger
	},
	title: {
		expression: sql`${tracks.titleKey}`,
		keyOf: (track) => track.titleKey,
		accepts: isText
	},
	artist: {
		expression: sql`${tracks.artistKey}`,
		keyOf: (track) => track.artistKey,
		accepts: isText
	},
	library: {
		expression: sql`(select ${tenants.name} from ${tenants} where ${tenants.id} = ${tracks.tenantId})`,
		keyOf: (track) => track.libraryName,
		accepts: isText
	},
	album: {
		expression: albumSortKey(tracks.album),
		keyOf: (track) => track.album ?? '',
		accepts: isText
	},
	durationMs: {
		expression: durationSortKey(tracks.durationMs),
		keyOf: (track) => track.durationMs ?? -1,
		accepts: isInteger
	}
};

const parseSort = (sort: TrackSort) => {
	const [field, direction] = sort.split(':') as [SortField, SortDirection];
	return { ...sortDefinitions[field], direction };
};

export function acceptsSortKey(sort: TrackSort, key: unknown): key is TrackSortKey {
	return parseSort(sort).accepts(key);
}

export function trackOrder(sort: TrackSort): SQL[] {
	const { expression, direction } = parseSort(sort);
	const order = direction === 'asc' ? asc : desc;
	return [order(expression), order(tracks.id)];
}

export function trackIsAfter(sort: TrackSort, position: TrackPosition): SQL {
	const { expression, direction } = parseSort(sort);
	const beyond = direction === 'asc' ? sql.raw('>') : sql.raw('<');
	return sql`${expression} ${beyond}= ${position.key} and (${expression}, ${tracks.id}) ${beyond} (${position.key}, ${position.id})`;
}

export function trackPosition(sort: TrackSort, track: SortableTrack): TrackPosition {
	return { key: parseSort(sort).keyOf(track), id: track.id as Id<'track'> };
}
