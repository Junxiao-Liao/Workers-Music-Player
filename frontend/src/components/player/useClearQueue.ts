import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { useUndoToast } from '../../ui';

export function useClearQueue() {
	const { t } = useTranslation();
	const undoable = useUndoToast();
	return () => {
		const { queue, positionMs, status, clearQueue, restoreQueue } = usePlayerStore.getState();
		clearQueue();
		undoable(t('queue_cleared'), () => restoreQueue(queue, positionMs, status === 'playing'));
	};
}
