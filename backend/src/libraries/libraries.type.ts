import type { Id, Iso8601 } from '../shared/shared.type';
import type { TenantRole } from '../tenants/tenants.type';

export type LibraryListItemDto = {
	id: Id<'tenant'>;
	name: string;
	role: TenantRole | null;
	trackCount: number;
	totalDurationMs: number;
	createdAt: Iso8601;
	updatedAt: Iso8601;
};

export type AddedSongsDto = {
	libraryId: Id<'tenant'>;
	libraryName: string;
	added: number;
	alreadyPresent: number;
};
