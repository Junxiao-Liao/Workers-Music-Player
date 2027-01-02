import { sql } from 'drizzle-orm';

export const countRows = sql<number>`count(*)`.mapWith(Number);

export const countsById = (rows: readonly { id: string; count: number }[]): ReadonlyMap<string, number> =>
	new Map(rows.map(({ id, count }) => [id, count]));
