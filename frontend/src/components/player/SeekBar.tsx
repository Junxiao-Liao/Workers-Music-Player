import { useState, type KeyboardEvent } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { Slider } from '../../ui';
import { formatDuration } from './format';
import styles from './seek-bar.module.css';

const keyOffsetsMs: Readonly<Record<string, number>> = {
	ArrowLeft: -5_000,
	ArrowDown: -5_000,
	ArrowRight: 5_000,
	ArrowUp: 5_000,
	PageDown: -30_000,
	PageUp: 30_000
};

type SeekBarProps = {
	timesBelow?: boolean;
	countsDown?: boolean;
};

export function SeekBar({ timesBelow = false, countsDown = false }: SeekBarProps) {
	const { t } = useTranslation();
	const positionMs = usePlayerStore((state) => state.positionMs);
	const durationMs = usePlayerStore((state) => state.durationMs);
	const seek = usePlayerStore((state) => state.seek);
	const [scrubMs, setScrubMs] = useState<number | null>(null);
	const clamp = (valueMs: number) => Math.max(0, Math.min(valueMs, durationMs));
	const shownMs = clamp(scrubMs ?? positionMs);

	const nudge = (event: KeyboardEvent) => {
		const offsetMs = keyOffsetsMs[event.key];
		if (offsetMs === undefined || durationMs <= 0) return;
		event.preventDefault();
		event.stopPropagation();
		seek(clamp(usePlayerStore.getState().positionMs + offsetMs));
	};

	const commit = (valueMs: number) => {
		seek(valueMs);
		setScrubMs(null);
	};

	return (
		<div
			className={styles.seek}
			data-times-below={timesBelow || undefined}
			data-counts-down={countsDown || undefined}
			data-base-ui-swipe-ignore=""
			onKeyDownCapture={nudge}
			onTouchCancel={() => setScrubMs(null)}
		>
			<span className={styles.elapsed}>{formatDuration(shownMs)}</span>
			<div className={styles.track}>
				<Slider
					label={t('player_seek')}
					value={shownMs}
					max={Math.max(durationMs, 1)}
					step={1_000}
					disabled={durationMs <= 0}
					valueText={(valueMs) => `${formatDuration(valueMs)} / ${formatDuration(durationMs)}`}
					onValueChange={setScrubMs}
					onValueCommitted={commit}
				/>
			</div>
			<span className={styles.total}>{countsDown ? `−${formatDuration(durationMs - shownMs)}` : formatDuration(durationMs)}</span>
		</div>
	);
}
