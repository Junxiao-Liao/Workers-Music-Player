import { useEffect, useEffectEvent, useState, type MouseEvent } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { songCover } from '../../domain/song-cover';
import { useDesktop } from '../../hooks/useDesktop';
import { usePlayerStore } from '../../stores/player/player-store';
import type { PlayerQueueItem } from '../../stores/player/types';
import { useCoverStage } from '../../ui';
import { withVars } from '../../ui/lib/css-vars';
import { DesktopPlayer } from './DesktopPlayer';
import { followedLink } from './followed-link';
import styles from './full-player.module.css';
import { PhonePlayer } from './PhonePlayer';
import { currentItemOf, isPlayingOf } from './playback';
import { usePlayerEntry } from './player-entry';
import { shownStage, type PlayerStage } from './player-stage';
import { hasUpcoming } from './queue-view';
import { useScreenWake } from './useScreenWake';

function PlayerPopup({ item, onLeave }: { item: PlayerQueueItem; onLeave: (path: string) => void }) {
	const desktop = useDesktop();
	const upcoming = usePlayerStore(hasUpcoming);
	const playing = usePlayerStore(isPlayingOf);
	const [chosen, choose] = useState<PlayerStage>('lyrics');
	const stage = shownStage(chosen, { song: item.track, showsQueue: desktop && upcoming });
	const coverStage = useCoverStage(songCover(item.track));
	useScreenWake(playing && stage === 'lyrics');
	const View = desktop ? DesktopPlayer : PhonePlayer;
	const followLink = (event: MouseEvent) => {
		const path = followedLink(event);
		if (path === null) return;
		event.preventDefault();
		onLeave(path);
	};
	return (
		<Drawer.Popup
			data-player
			className={styles.popup}
			style={withVars(coverStage.tone ? { '--stage-tone': coverStage.tone } : {})}
			initialFocus={(openedBy) => openedBy !== 'touch'}
			onClickCapture={followLink}
		>
			<View item={item} stage={stage} onStage={choose} coverStage={coverStage} />
		</Drawer.Popup>
	);
}

export function FullPlayer() {
	const item = usePlayerStore(currentItemOf);
	const { open, close, leaveFor } = usePlayerEntry();
	const abandoned = open && item === null;
	const abandon = useEffectEvent(close);
	useEffect(() => {
		if (abandoned) abandon();
	}, [abandoned]);
	return (
		<Drawer.Root open={open && item !== null} onOpenChange={(next) => (next ? undefined : close())}>
			<Drawer.Portal>
				<Drawer.Viewport className={styles.viewport}>{item ? <PlayerPopup item={item} onLeave={leaveFor} /> : null}</Drawer.Viewport>
			</Drawer.Portal>
		</Drawer.Root>
	);
}
