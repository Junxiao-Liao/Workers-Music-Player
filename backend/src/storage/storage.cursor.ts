import { and, desc, eq, lt, or, type SQL } from 'drizzle-orm';
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core';
import { z } from 'zod';
import { validationError } from '../http/api-error';
import { decodeBase64Cursor, encodeBase64Cursor } from '../shared/cursor';
import { seconds } from './sql-fragments';
import type { Page } from './storage.type';

const momentSchema = z.object({ at: z.number().int().nonnegative(), id: z.string().min(1) });

type Moment = z.infer<typeof momentSchema>;

export type PageQuery = {
	limit: number;
	cursor?: string | undefined;
};

const parseMoment = (cursor: string): Moment | null => {
	try {
		return momentSchema.safeParse(decodeBase64Cursor(cursor)).data ?? null;
	} catch {
		return null;
	}
};

export const isBeforeCursor = (cursor: string | undefined, at: SQLiteColumn, id: SQLiteColumn): SQL | undefined => {
	if (cursor === undefined) return undefined;
	const moment = parseMoment(cursor);
	if (!moment) throw validationError({ cursor: 'Invalid cursor.' });
	const date = new Date(moment.at * 1000);
	return or(lt(at, date), and(eq(at, date), lt(id, moment.id)));
};

export const newestFirst = (at: SQLiteColumn, id: SQLiteColumn) => [desc(at), desc(id)] as const;

export const toPage = <TRow, TItem>(
	rows: readonly TRow[],
	limit: number,
	momentOf: (row: TRow) => { at: Date; id: string },
	toItem: (row: TRow) => TItem
): Page<TItem> => {
	const visible = rows.slice(0, limit);
	const last = visible.at(-1);
	const moment = last && rows.length > limit ? momentOf(last) : null;
	return {
		items: visible.map(toItem),
		nextCursor: moment ? encodeBase64Cursor({ at: seconds(moment.at), id: moment.id } satisfies Moment) : null
	};
};
