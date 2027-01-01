import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { useUndoToast } from '../../ui';
import { currentIndexOf } from './queue-view';

export function useClearQueue() {
	const { t } = useTranslation();
	const undoable = useUndoToast();
	return () => {
		const { queue, currentItemId, positionMs, status, clearQueue, setQueue } = usePlayerStore.getState();
		const songs = queue.map((item) => item.track);
		const index = Math.max(0, currentIndexOf({ queue, currentItemId }));
		clearQueue();
		undoable(t('queue_cleared'), () => setQueue(songs, index, status === 'playing', positionMs));
	};
}
