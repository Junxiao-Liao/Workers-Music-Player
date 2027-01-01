import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { Button, EmptyState, IconButton } from '../../ui';
import { CloseGlyph } from '../../ui/icon/glyphs';
import { queueSlice } from './queue-view';
import { QueueList } from './QueueList';
import styles from './queue.module.css';
import { useClearQueue } from './useClearQueue';

type QueueViewProps = { look: 'stage'; onClose?: never } | { look: 'panel'; onClose: () => void };

export function QueueView({ look, onClose }: QueueViewProps) {
	const { t } = useTranslation();
	const queue = usePlayerStore((state) => state.queue);
	const currentItemId = usePlayerStore((state) => state.currentItemId);
	const slice = queueSlice(look, queue, currentItemId);
	const clear = useClearQueue();
	return (
		<div className={styles.view}>
			<div className={styles.header}>
				<h2 className={styles.heading}>{t(look === 'stage' ? 'queue_up_next' : 'queue_title')}</h2>
				{slice.items.length > 0 ? (
					<Button size="small" variant="ghost" onClick={clear}>
						{t('queue_clear')}
					</Button>
				) : null}
				{onClose ? <IconButton size="small" label={t('ui_close')} icon={CloseGlyph} onClick={onClose} /> : null}
			</div>
			{slice.items.length > 0 ? <QueueList {...slice} look={look} /> : <EmptyState message={t('queue_empty')} />}
		</div>
	);
}
