import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';

const likePattern = (text: string): string => `%${text.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;

export const contains = (column: SQLWrapper, text: string): SQL => sql`${column} like ${likePattern(text)} escape '\\'`;
