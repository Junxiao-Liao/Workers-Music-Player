import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';

const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;

export const contains = (column: SQLWrapper, text: string): SQL => sql`${column} like ${likePattern(text)} escape '\\'`;

export const countRows = sql<number>`count(*)`.mapWith(Number);

export const countsById = (rows: readonly { id: string; count: number }[]): ReadonlyMap<string, number> =>
	new Map(rows.map(({ id, count }) => [id, count]));
