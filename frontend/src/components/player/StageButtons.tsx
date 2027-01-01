import type { TrackDto } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { usePlayerUiStore, type PlayerStage } from '../../stores/ui/player-ui';
import { IconButton } from '../../ui';
import { LyricsGlyph, QueueGlyph } from '../../ui/icon/glyphs';
import { hasUpcoming } from './queue-view';

type StageButtonsProps = {
	song: TrackDto;
	stage: PlayerStage;
	pressedMark: 'fill' | 'none';
};

export function StageButtons({ song, stage, pressedMark }: StageButtonsProps) {
	const { t } = useTranslation();
	const setStage = usePlayerUiStore((state) => state.setStage);
	const upcoming = usePlayerStore(hasUpcoming);
	const toggle = (target: PlayerStage) => () => setStage(stage === target ? 'cover' : target);
	return (
		<>
			{song.lyricsStatus === 'none' ? null : (
				<IconButton label={t('player_view_lyrics')} icon={LyricsGlyph} pressed={stage === 'lyrics'} pressedMark={pressedMark} onClick={toggle('lyrics')} />
			)}
			<IconButton label={t('player_view_queue')} icon={QueueGlyph} disabled={!upcoming} pressed={stage === 'queue'} pressedMark={pressedMark} onClick={toggle('queue')} />
		</>
	);
}
