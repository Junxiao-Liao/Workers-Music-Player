import { z } from 'zod';
import { adminListQuerySchema } from '../admin.dto';

export const songListQuerySchema = adminListQuerySchema.extend({
	tenantId: z.string().optional()
});

export const deleteSongsSchema = z.object({
	trackIds: z.array(z.string()).min(1).max(50)
});
