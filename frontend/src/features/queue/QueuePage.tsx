import { useMemo } from 'react';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { PageSection } from '../../components/PageSection';
import { currentItemOf } from '../../components/player/playback';
import { queueSlice } from '../../components/player/queue-view';
import { QueueRow } from '../../components/player/QueueRow';
import { useClearQueue } from '../../components/player/useClearQueue';
import { useQueueRows } from '../../components/player/useQueueRows';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import type { PlayerQueueItem } from '../../stores/player/types';
import { Button, ButtonLink, PageState, useRowHeight, VirtualRows, windowScroller } from '../../ui';
import { useRowArtSize } from '../songs/useRowArtSize';
import styles from './queue-page.module.css';

const coveredByChrome = { top: 112, bottom: 140 };
const nowPlayingArtSize = 56;

function useWindowQueue(items: readonly PlayerQueueItem[], start: number) {
	const scroller = useMemo(() => windowScroller(coveredByChrome), []);
	return useQueueRows({ items, start, rowHeight: useRowHeight(), scroller });
}

function NowPlaying({ item }: { item: PlayerQueueItem }) {
	const { t } = useTranslation();
	const { rowProps } = useWindowQueue([item], 0);
	return (
		<div role="list" aria-label={t('queue_now_playing')} className={styles.nowPlaying}>
			<QueueRow {...rowProps(item, 0)} artSize={nowPlayingArtSize} />
		</div>
	);
}

function Waiting({ items, start }: { items: readonly PlayerQueueItem[]; start: number }) {
	const { t } = useTranslation();
	const artSize = useRowArtSize();
	const { drag, rowProps } = useWindowQueue(items, start);
	return (
		<PageSection title={t('queue_up_next')}>
			<VirtualRows
				role="list"
				label={t('queue_up_next')}
				items={items}
				itemKey={(item) => item.id}
				drag={drag}
				renderRow={(item, index) => {
					const row = rowProps(item, index);
					const playFromTop = () => {
						row.onPlay();
						window.scrollTo({ top: 0 });
					};
					return <QueueRow {...row} artSize={artSize} onPlay={playFromTop} />;
				}}
			/>
		</PageSection>
	);
}

export function QueuePage() {
	const { t } = useTranslation();
	const queue = usePlayerStore((state) => state.queue);
	const current = usePlayerStore(currentItemOf);
	const clear = useClearQueue();
	const waiting = queueSlice('stage', queue, current?.id ?? null);

	return (
		<>
			<ScreenHeader title={t('queue_title')}>
				{queue.length > 0 ? (
					<Button size="small" variant="ghost" onClick={clear}>
						{t('queue_clear')}
					</Button>
				) : null}
			</ScreenHeader>
			{queue.length === 0 ? (
				<PageState
					message={t('queue_empty')}
					action={
						<ButtonLink to="/library" variant="primary">
							{t('songs_title')}
						</ButtonLink>
					}
				/>
			) : null}
			<div className={styles.queue}>
				{current ? <NowPlaying item={current} /> : null}
				{waiting.items.length > 0 ? <Waiting {...waiting} /> : null}
			</div>
		</>
	);
}
