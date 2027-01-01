import { isValidUsername } from '../../../domain/username';
import { useTranslation } from '../../../i18n/useTranslation';
import { useChangePersonMutation, type AdminPerson } from '../../../queries/admin-people';
import { RenameDialog } from '../RenameDialog';

export function ChangeUsernameDialog({ person, onClose }: { person: AdminPerson; onClose: () => void }) {
	const { t } = useTranslation();
	const change = useChangePersonMutation();
	return (
		<RenameDialog
			title={t('admin_change_username')}
			label={t('auth_username')}
			current={person.username}
			errorKeyFor={(username) => (isValidUsername(username) ? null : 'admin_error_username_format')}
			change={change}
			onSave={(username) => change.mutate({ id: person.id, username }, { onSuccess: onClose })}
			onClose={onClose}
		/>
	);
}
