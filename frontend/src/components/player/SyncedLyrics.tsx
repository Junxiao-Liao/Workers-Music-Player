import { memo, type FocusEvent, type KeyboardEvent } from 'react';
import type { LyricCue } from '../../domain/lyrics';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { Button } from '../../ui';
import styles from './lyrics.module.css';
import { useActiveCue } from './useActiveCue';
import { useFollowedLine } from './useFollowedLine';

const scrollKeys: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End']);

function jumpTo(timeMs: number) {
	const { status, seek, resumeAt } = usePlayerStore.getState();
	if (status === 'playing') seek(timeMs);
	else resumeAt(timeMs);
}

type CueProps = {
	cue: LyricCue;
	index: number;
	active: boolean;
	closing: boolean;
	onJump: () => void;
};

const Cue = memo(function Cue({ cue, index, active, closing, onJump }: CueProps) {
	if (cue.kind === 'rest') {
		return (
			<span aria-hidden className={styles.rest} data-line={index} data-current={active || undefined} data-closing={closing || undefined}>
				<i />
				<i />
				<i />
			</span>
		);
	}
	return (
		<button
			type="button"
			className={styles.line}
			data-line={index}
			aria-current={active || undefined}
			onClick={() => {
				onJump();
				jumpTo(cue.timeMs);
			}}
		>
			<span className={styles.original}>{cue.text}</span>
			{cue.translation ? <span className={styles.translation}>{cue.translation}</span> : null}
		</button>
	);
});

export function SyncedLyrics({ cues }: { cues: readonly LyricCue[] }) {
	const { t } = useTranslation();
	const activeIndex = useActiveCue(cues);
	const { scroller, lineAway, pauseFollowing, resumeFollowing } = useFollowedLine(activeIndex);
	const pauseOnTabbing = (event: FocusEvent<HTMLElement>) => {
		if (event.target.matches(':focus-visible')) pauseFollowing();
	};
	const pauseOnScrollKey = (event: KeyboardEvent) => {
		if (scrollKeys.has(event.key)) pauseFollowing();
	};
	return (
		<div className={styles.frame}>
			<div
				ref={scroller}
				className={styles.synced}
				onWheel={pauseFollowing}
				onTouchMove={pauseFollowing}
				onFocus={pauseOnTabbing}
				onKeyDown={pauseOnScrollKey}
			>
				{cues.map((cue, index) => (
					<Cue
						key={`${cue.timeMs}-${cue.kind}`}
						cue={cue}
						index={index}
						active={index === activeIndex}
						closing={index === cues.length - 1}
						onJump={resumeFollowing}
					/>
				))}
			</div>
			{lineAway ? (
				<div className={styles.follow}>
					<Button onClick={resumeFollowing}>{t('lyrics_follow')}</Button>
				</div>
			) : null}
		</div>
	);
}
