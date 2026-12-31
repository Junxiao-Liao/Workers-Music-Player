import { apiError } from '../../http/api-error';
import type { Id } from '../../shared/shared.type';
import type { TenantDto } from '../../tenants/tenants.type';
import type { LibrariesRepository } from './libraries.repository';

export const libraryNotFound = () => apiError(404, 'tenant_not_found', 'Tenant not found.');

export async function requireLibrary(libraries: LibrariesRepository, tenantId: Id<'tenant'>): Promise<TenantDto> {
	const library = await libraries.findById(tenantId);
	if (!library) throw libraryNotFound();
	return library;
}
