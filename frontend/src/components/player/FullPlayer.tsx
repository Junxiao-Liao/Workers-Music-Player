import { useEffect } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { useLocation } from 'react-router';
import type { TrackDto } from '../../api/client';
import { songCover } from '../../domain/song-cover';
import { useDesktop } from '../../hooks/useDesktop';
import { usePlayerStore } from '../../stores/player/player-store';
import type { PlayerQueueItem } from '../../stores/player/types';
import { usePlayerUiStore, type PlayerStage } from '../../stores/ui/player-ui';
import { useCoverStage } from '../../ui';
import { withVars } from '../../ui/lib/css-vars';
import { DesktopPlayer } from './DesktopPlayer';
import styles from './full-player.module.css';
import { PhonePlayer } from './PhonePlayer';
import { currentItemOf, isPlayingOf } from './playback';
import { hasUpcoming } from './queue-view';
import { useScreenWake } from './useScreenWake';

function useCloseOnNavigate(close: () => void) {
	const { pathname } = useLocation();
	useEffect(close, [close, pathname]);
}

type StageFacts = { song: TrackDto | undefined; upcoming: boolean; desktop: boolean };

const stageFor = (chosen: PlayerStage | null, { song, upcoming, desktop }: StageFacts): PlayerStage => {
	const resting = desktop ? 'queue' : 'cover';
	const stage = chosen === 'lyrics' && song?.lyricsStatus === 'none' ? resting : (chosen ?? resting);
	return stage === 'queue' && !upcoming ? 'cover' : stage;
};

const closePlayer = () => usePlayerUiStore.getState().setFullPlayerOpen(false);

function PlayerPopup({ item, stage, desktop }: { item: PlayerQueueItem; stage: PlayerStage; desktop: boolean }) {
	const coverStage = useCoverStage(songCover(item.track));
	const View = desktop ? DesktopPlayer : PhonePlayer;
	return (
		<Drawer.Popup
			data-player
			data-stage={stage}
			className={styles.popup}
			style={withVars(coverStage.tone ? { '--stage-tone': coverStage.tone } : {})}
			initialFocus={(openedBy) => openedBy !== 'touch'}
		>
			<View item={item} stage={stage} coverStage={coverStage} />
		</Drawer.Popup>
	);
}

export function FullPlayer() {
	const desktop = useDesktop();
	const open = usePlayerUiStore((state) => state.fullPlayerOpen);
	const setOpen = usePlayerUiStore((state) => state.setFullPlayerOpen);
	const chosenStage = usePlayerUiStore((state) => state.stage);
	const item = usePlayerStore(currentItemOf);
	const upcoming = usePlayerStore(hasUpcoming);
	const stage = stageFor(chosenStage, { song: item?.track, upcoming, desktop });
	const empty = item === null;
	const playing = usePlayerStore(isPlayingOf);
	useScreenWake(open && playing && stage === 'lyrics');
	useCloseOnNavigate(closePlayer);
	useEffect(() => {
		if (empty) closePlayer();
	}, [empty]);
	return (
		<Drawer.Root open={open && !empty} onOpenChange={(next) => setOpen(next)}>
			<Drawer.Portal>
				<Drawer.Viewport className={styles.viewport}>{item ? <PlayerPopup item={item} stage={stage} desktop={desktop} /> : null}</Drawer.Viewport>
			</Drawer.Portal>
		</Drawer.Root>
	);
}
