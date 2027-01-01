import type { LibraryRole } from './permissions';

const roleLabelKeys = {
	owner: 'role_owner',
	member: 'role_member',
	viewer: 'role_viewer'
} as const satisfies Record<LibraryRole, string>;

type Translate = (key: string) => string;

export function roleLabel(translate: Translate, role: LibraryRole): string {
	return translate(roleLabelKeys[role]);
}
