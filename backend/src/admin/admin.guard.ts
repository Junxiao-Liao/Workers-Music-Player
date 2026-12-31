import { requireAdmin, requireSession } from '../middleware/middleware.guard';

export const adminGuards = [requireSession(), requireAdmin()] as const;
