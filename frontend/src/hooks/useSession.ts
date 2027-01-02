import type { SessionDto } from '../api/client';
import { useSessionQuery } from '../queries/session';

export const useSession = (): SessionDto | undefined => useSessionQuery().data;
