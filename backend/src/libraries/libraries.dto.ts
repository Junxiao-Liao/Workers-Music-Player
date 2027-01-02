import { z } from 'zod';

const MAX_SONGS_PER_REQUEST = 1000;

export const librariesQuerySchema = z.object({
	q: z.string().trim().optional()
});

export const addSongsSchema = z.object({
	trackIds: z.array(z.string().min(1)).min(1).max(MAX_SONGS_PER_REQUEST)
});
