import { useCallback } from 'react';
import type { TrackDto } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { deleteSong } from '../../queries/trackMutations';
import { showToast, useUndoToast } from '../../ui';

export function useDeleteSong() {
	const { t } = useTranslation();
	const undoable = useUndoToast();
	return useCallback(
		(song: TrackDto, onDeleted?: () => void) => {
			const report = () => showToast(t('song_restore_failed'), { tone: 'error' });
			deleteSong(song).then(
				(restore) => {
					onDeleted?.();
					undoable(t('song_deleted', { title: song.title }), () => void restore().catch(report));
				},
				() => showToast(t('track_delete_error'), { tone: 'error' })
			);
		},
		[t, undoable]
	);
}
