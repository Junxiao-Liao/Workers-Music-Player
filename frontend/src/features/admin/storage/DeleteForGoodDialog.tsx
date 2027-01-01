import { errorKeyOf } from '../../../domain/error-key';
import { useTranslation } from '../../../i18n/useTranslation';
import type { useDeleteSongForGoodMutation } from '../../../queries/admin-storage';
import { ConfirmDialog, showToast } from '../../../ui';

type DeleteForGoodDialogProps = {
	song: { id: string; title: string };
	remove: ReturnType<typeof useDeleteSongForGoodMutation>;
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

export function DeleteForGoodDialog({ song: { id, title }, remove, open, onOpenChange }: DeleteForGoodDialogProps) {
	const { t } = useTranslation();
	const confirm = () =>
		remove.mutate(id, {
			onSuccess: () => onOpenChange(false),
			onError: (error) => {
				onOpenChange(false);
				showToast(t(errorKeyOf(error)), { tone: 'error' });
			}
		});
	return (
		<ConfirmDialog
			open={open}
			onOpenChange={onOpenChange}
			title={t('storage_delete_confirm', { title })}
			confirmLabel={t('storage_delete_for_good')}
			pending={remove.isPending}
			onConfirm={confirm}
		/>
	);
}
