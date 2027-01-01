import type { TrackDto } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { IconButton } from '../../ui';
import { LyricsGlyph, QueueGlyph } from '../../ui/icon/glyphs';
import { hasLyrics, type PlayerStage } from './player-stage';
import { hasUpcoming } from './queue-view';

type StageButtonsProps = {
	song: TrackDto;
	stage: PlayerStage;
	onStage: (stage: PlayerStage) => void;
};

export function StageButtons({ song, stage, onStage }: StageButtonsProps) {
	const { t } = useTranslation();
	const upcoming = usePlayerStore(hasUpcoming);
	return (
		<>
			{hasLyrics(song) ? (
				<IconButton
					label={t('lyrics_title')}
					icon={LyricsGlyph}
					pressed={stage === 'lyrics'}
					onClick={() => onStage(stage === 'lyrics' ? 'cover' : 'lyrics')}
				/>
			) : null}
			<IconButton
				label={t('player_view_queue')}
				icon={QueueGlyph}
				disabled={!upcoming}
				pressed={stage === 'queue'}
				onClick={() => onStage(stage === 'queue' ? 'lyrics' : 'queue')}
			/>
		</>
	);
}
