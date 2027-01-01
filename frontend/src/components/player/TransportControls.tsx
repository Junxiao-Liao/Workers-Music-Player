import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { IconButton } from '../../ui';
import { NextGlyph, PauseGlyph, PlayGlyph, PreviousGlyph, RepeatGlyph, RepeatOneGlyph, ShuffleGlyph } from '../../ui/icon/glyphs';
import { isPlayingOf } from './playback';
import styles from './player.module.css';

type TransportSize = 'medium' | 'large';

export function PlayButton({ size = 'medium', bare = false }: { size?: TransportSize; bare?: boolean }) {
	const { t } = useTranslation();
	const playing = usePlayerStore(isPlayingOf);
	const togglePlay = usePlayerStore((state) => state.togglePlay);
	return (
		<IconButton
			variant={bare ? 'bare' : 'primary'}
			size={size}
			label={t(playing ? 'player_pause' : 'player_play')}
			icon={playing ? PauseGlyph : PlayGlyph}
			onClick={togglePlay}
		/>
	);
}

export function NextButton({ size = 'medium' }: { size?: TransportSize }) {
	const { t } = useTranslation();
	const next = usePlayerStore((state) => state.next);
	return <IconButton variant="bare" size={size} label={t('player_next')} icon={NextGlyph} onClick={next} />;
}

function PreviousButton({ size = 'medium' }: { size?: TransportSize }) {
	const { t } = useTranslation();
	const previous = usePlayerStore((state) => state.previous);
	return <IconButton variant="bare" size={size} label={t('player_prev')} icon={PreviousGlyph} onClick={previous} />;
}

export function ShuffleButton() {
	const { t } = useTranslation();
	const shuffle = usePlayerStore((state) => state.shuffle);
	const toggleShuffle = usePlayerStore((state) => state.toggleShuffle);
	return <IconButton label={t('player_shuffle')} icon={ShuffleGlyph} pressed={shuffle} pressedMark="dot" onClick={toggleShuffle} />;
}

export function RepeatButton() {
	const { t } = useTranslation();
	const repeatOne = usePlayerStore((state) => state.repeatOne);
	const toggleRepeatOne = usePlayerStore((state) => state.toggleRepeatOne);
	return (
		<IconButton
			label={t('player_repeat_one')}
			icon={repeatOne ? RepeatOneGlyph : RepeatGlyph}
			pressed={repeatOne}
			pressedMark="dot"
			onClick={toggleRepeatOne}
		/>
	);
}

export function PlaybackButtons({ size = 'medium' }: { size?: TransportSize }) {
	return (
		<div className={styles.playback} data-size={size}>
			<PreviousButton size={size} />
			<PlayButton size={size} />
			<NextButton size={size} />
		</div>
	);
}

export function TransportControls({ size = 'medium' }: { size?: TransportSize }) {
	return (
		<div className={styles.transport} data-size={size}>
			<ShuffleButton />
			<PlaybackButtons size={size} />
			<RepeatButton />
		</div>
	);
}
