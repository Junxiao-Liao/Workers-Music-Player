import type { PlayerQueueItem } from '../../stores/player/types';
import type { PlayerStage } from '../../stores/ui/player-ui';
import type { CoverStage } from '../../ui';

export type PlayerViewProps = {
	item: PlayerQueueItem;
	stage: PlayerStage;
	coverStage: CoverStage;
};
