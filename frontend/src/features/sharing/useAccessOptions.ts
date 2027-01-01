import { libraryRoles, type LibraryRole } from '../../domain/permissions';
import { roleLabel } from '../../domain/role-label';
import { useTranslation } from '../../i18n/useTranslation';
import type { SelectOption } from '../../ui';

export function useAccessOptions(): readonly SelectOption<LibraryRole>[] {
	const { t } = useTranslation();
	return libraryRoles.map((role) => ({ value: role, label: roleLabel(t, role) }));
}
