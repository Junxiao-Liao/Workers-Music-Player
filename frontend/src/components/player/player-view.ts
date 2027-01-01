import type { PlayerQueueItem } from '../../stores/player/types';
import type { CoverStage } from '../../ui';
import type { PlayerStage } from './player-stage';

export type PlayerViewProps = {
	item: PlayerQueueItem;
	stage: PlayerStage;
	onStage: (stage: PlayerStage) => void;
	coverStage: CoverStage;
};
