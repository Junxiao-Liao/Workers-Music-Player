import { sql } from 'drizzle-orm';

export type PositionUpdate = {
	id: string;
	positionFrac: number;
};

export const positionSource = (updates: readonly PositionUpdate[]) => ({
	rows: sql`json_each(${JSON.stringify(updates)}) as placement`,
	id: sql<string>`placement.value ->> 'id'`,
	positionFrac: sql<number>`placement.value ->> 'positionFrac'`
});
