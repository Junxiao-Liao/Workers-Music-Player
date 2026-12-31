import { useTranslation } from 'react-i18next';
import type { TrackDto } from '../../api/client';
import { useDeleteTrackMutation } from '../../queries/trackMutations';
import { ConfirmDialog, showToast } from '../../ui';

type DeleteSongDialogProps = {
	song: TrackDto;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onDeleted?: () => void;
};

export function DeleteSongDialog({ song, open, onOpenChange, onDeleted }: DeleteSongDialogProps) {
	const { t } = useTranslation();
	const remove = useDeleteTrackMutation(song.id);
	const confirm = () =>
		remove.mutate(undefined, {
			onSuccess: () => {
				onOpenChange(false);
				onDeleted?.();
			},
			onError: () => showToast(t('track_delete_error'), { tone: 'error' })
		});
	return (
		<ConfirmDialog
			open={open}
			onOpenChange={onOpenChange}
			title={t('song_delete_confirm', { title: song.title })}
			confirmLabel={t('action_delete')}
			pending={remove.isPending}
			onConfirm={confirm}
		/>
	);
}
