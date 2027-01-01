import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerUiStore } from '../../stores/ui/player-ui';
import styles from './queue.module.css';
import { QueueView } from './QueueView';

export function QueuePanel() {
	const { t } = useTranslation();
	const open = usePlayerUiStore((state) => state.queueOpen);
	const setOpen = usePlayerUiStore((state) => state.setQueueOpen);
	if (!open) return null;
	return (
		<aside aria-label={t('queue_title')} className={styles.panel}>
			<QueueView look="panel" onClose={() => setOpen(false)} />
		</aside>
	);
}
