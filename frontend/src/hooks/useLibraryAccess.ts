import { libraryAccess } from '../domain/permissions';
import { useSessionQuery } from '../queries/session';

export function useLibraryAccess() {
	return libraryAccess(useSessionQuery().data);
}
