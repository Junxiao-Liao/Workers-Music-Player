import { useEffect } from 'react';
import { useDesktop } from '../../hooks/useDesktop';
import { usePlayerUiStore } from '../../stores/ui/player-ui';
import { FullPlayer } from './FullPlayer';
import { PlayerBar } from './PlayerBar';
import { QueuePanel } from './QueuePanel';
import { usePlayerShortcuts } from './usePlayerShortcuts';

export function PlayerSurface() {
	usePlayerShortcuts();
	const desktop = useDesktop();
	useEffect(() => {
		if (!desktop) usePlayerUiStore.getState().setQueueOpen(false);
	}, [desktop]);
	return (
		<>
			<PlayerBar />
			{desktop ? <QueuePanel /> : null}
			<FullPlayer />
		</>
	);
}
