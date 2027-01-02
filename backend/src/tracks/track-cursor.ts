import { z } from 'zod';
import { validationError } from '../http/api-error';
import { decodeBase64Cursor, encodeBase64Cursor } from '../shared/cursor';
import type { Id } from '../shared/shared.type';
import { acceptsSortKey, type TrackPosition } from './track-paging';
import { trackSortSchema, type TrackQuery } from './tracks.dto';

const trackCursorSchema = z.object({
	v: z.literal(3),
	q: z.string().nullable(),
	libraryId: z.string().nullable(),
	includePending: z.boolean(),
	sort: trackSortSchema,
	key: z.union([z.string(), z.number()]),
	id: z.string().min(1)
});

type TrackCursor = z.infer<typeof trackCursorSchema>;

const parseCursor = (cursor: string): TrackCursor | null => {
	try {
		return trackCursorSchema.safeParse(decodeBase64Cursor(cursor)).data ?? null;
	} catch {
		return null;
	}
};

const belongsToQuery = (cursor: TrackCursor, query: TrackQuery): boolean =>
	cursor.q === (query.q ?? null) &&
	cursor.libraryId === (query.libraryId ?? null) &&
	cursor.includePending === query.includePending &&
	cursor.sort === query.sort &&
	acceptsSortKey(query.sort, cursor.key);

export function encodeTrackCursor(query: TrackQuery, position: TrackPosition): string {
	return encodeBase64Cursor({
		v: 3,
		q: query.q ?? null,
		libraryId: query.libraryId ?? null,
		includePending: query.includePending,
		sort: query.sort,
		...position
	} satisfies TrackCursor);
}

export function decodeTrackCursor(cursor: string, query: TrackQuery): TrackPosition {
	const parsed = parseCursor(cursor);
	if (!parsed || !belongsToQuery(parsed, query)) {
		throw validationError({ cursor: 'Invalid cursor.' });
	}
	return { key: parsed.key, id: parsed.id as Id<'track'> };
}
