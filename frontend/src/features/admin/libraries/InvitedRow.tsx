import { libraryRoles, type LibraryRole } from '../../../domain/permissions';
import { roleLabel } from '../../../domain/role-label';
import { useTranslation } from '../../../i18n/useTranslation';
import type { PersonChoice } from '../../../queries/admin-people';
import { Avatar, Button, ListRow, Menu } from '../../../ui';
import { ChevronDownGlyph } from '../../../ui/icon/glyphs';

export type Invited = PersonChoice & { role: LibraryRole };

type InvitedRowProps = {
	person: Invited;
	onRoleChange: (role: LibraryRole) => void;
	onWithdraw: () => void;
};

export function InvitedRow({ person: { username, role }, onRoleChange, onWithdraw }: InvitedRowProps) {
	const { t } = useTranslation();
	return (
		<ListRow
			start={<Avatar name={username} size={36} />}
			title={username}
			end={
				<Menu
					trigger={
						<Button size="small" variant="ghost" iconEnd={ChevronDownGlyph} aria-label={t('share_access_of', { name: username, access: roleLabel(t, role) })}>
							{roleLabel(t, role)}
						</Button>
					}
					groups={[
						libraryRoles.map((choice) => ({ label: roleLabel(t, choice), current: choice === role, onSelect: () => onRoleChange(choice) })),
						[{ label: t('share_remove'), danger: true, onSelect: onWithdraw }]
					]}
				/>
			}
		/>
	);
}
