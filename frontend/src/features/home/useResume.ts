import { usePlayerStore } from '../../stores/player/player-store';
import { useSongPlayback } from '../songs/useSongPlayback';
import type { ResumeEntry } from './ContinueListening';
import { progressOf, type Progress } from './progress';

const secondMs = 1_000;

export type Resume = Progress & { current: boolean; playing: boolean; toggle: () => void };

export function useResume({ track, lastPositionMs }: ResumeEntry): Resume {
	const { isCurrent, playing, toggle } = useSongPlayback();
	const current = isCurrent(track.id);
	const livePositionMs = usePlayerStore((state) => (current ? Math.floor(state.positionMs / secondMs) * secondMs : 0));
	const positionMs = livePositionMs || lastPositionMs;
	return { ...progressOf(positionMs, track.durationMs), current, playing, toggle: () => toggle([track], 0, positionMs) };
}
