import type { TenantMembershipDto } from '../api/client';
import { useSession } from './useSession';

const none: readonly TenantMembershipDto[] = [];

export const useLibraries = (): readonly TenantMembershipDto[] => useSession()?.tenants ?? none;
