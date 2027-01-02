import { sql, type SQL } from 'drizzle-orm';

export const listed = (values: readonly string[]): SQL => sql`(select value from json_each(${JSON.stringify(values)}))`;
