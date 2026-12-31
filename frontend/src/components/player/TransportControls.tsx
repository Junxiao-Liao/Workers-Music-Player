import { useTranslation } from 'react-i18next';
import { usePlayerStore } from '../../stores/player/player-store';
import type { RepeatMode } from '../../stores/player/types';
import { IconButton } from '../../ui';
import { NextGlyph, PauseGlyph, PlayGlyph, PreviousGlyph, RepeatGlyph, RepeatOneGlyph, ShuffleGlyph } from '../../ui/icon/glyphs';
import { isPlayingOf } from './playback';
import styles from './player.module.css';

const nextRepeatMode: Readonly<Record<RepeatMode, RepeatMode>> = { off: 'all', all: 'one', one: 'off' };

type TransportSize = 'medium' | 'large';

export function PlayButton({ size = 'medium' }: { size?: TransportSize }) {
	const { t } = useTranslation();
	const playing = usePlayerStore(isPlayingOf);
	const togglePlay = usePlayerStore((state) => state.togglePlay);
	return <IconButton variant="primary" size={size} filled label={t(playing ? 'player_pause' : 'player_play')} icon={playing ? PauseGlyph : PlayGlyph} onClick={togglePlay} />;
}

export function NextButton({ size = 'medium' }: { size?: TransportSize }) {
	const { t } = useTranslation();
	const next = usePlayerStore((state) => state.next);
	return <IconButton size={size} filled label={t('player_next')} icon={NextGlyph} onClick={() => next()} />;
}

function PreviousButton({ size = 'medium' }: { size?: TransportSize }) {
	const { t } = useTranslation();
	const previous = usePlayerStore((state) => state.previous);
	return <IconButton size={size} filled label={t('player_prev')} icon={PreviousGlyph} onClick={previous} />;
}

function ShuffleButton() {
	const { t } = useTranslation();
	const shuffle = usePlayerStore((state) => state.shuffle);
	const toggleShuffle = usePlayerStore((state) => state.toggleShuffle);
	return <IconButton label={t('player_shuffle')} icon={ShuffleGlyph} pressed={shuffle} onClick={toggleShuffle} />;
}

function RepeatButton() {
	const { t } = useTranslation();
	const mode = usePlayerStore((state) => state.repeatMode);
	const setRepeatMode = usePlayerStore((state) => state.setRepeatMode);
	return (
		<IconButton
			label={t(mode === 'one' ? 'player_repeat_one' : 'player_repeat')}
			icon={mode === 'one' ? RepeatOneGlyph : RepeatGlyph}
			pressed={mode !== 'off'}
			onClick={() => setRepeatMode(nextRepeatMode[mode])}
		/>
	);
}

export function TransportControls({ size = 'medium' }: { size?: TransportSize }) {
	return (
		<div className={styles.transport} data-size={size}>
			<ShuffleButton />
			<PreviousButton size={size} />
			<PlayButton size={size} />
			<NextButton size={size} />
			<RepeatButton />
		</div>
	);
}
