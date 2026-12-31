import { useSessionQuery } from '../queries/session';

export function useActiveLibrary() {
	const session = useSessionQuery().data;
	const libraries = session?.tenants ?? [];
	const id = session?.activeTenantId ?? null;
	return { id, name: libraries.find((library) => library.tenantId === id)?.tenantName ?? null, libraries };
}
