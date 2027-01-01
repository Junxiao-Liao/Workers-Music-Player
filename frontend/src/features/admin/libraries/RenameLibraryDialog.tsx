import { useTranslation } from '../../../i18n/useTranslation';
import { useRenameLibraryMutation, type LibraryChoice } from '../../../queries/admin-libraries';
import { RenameDialog } from '../RenameDialog';

export function RenameLibraryDialog({ library: { id, name }, onClose }: { library: LibraryChoice; onClose: () => void }) {
	const { t } = useTranslation();
	const rename = useRenameLibraryMutation();
	return (
		<RenameDialog
			title={t('admin_rename_library')}
			label={t('playlist_field_name')}
			current={name}
			change={rename}
			onSave={(next) => rename.mutate({ id, name: next }, { onSuccess: onClose })}
			onClose={onClose}
		/>
	);
}
