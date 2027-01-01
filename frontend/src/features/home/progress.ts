const minuteMs = 60_000;

export type Progress = { share: string; minutesLeft: number | null };

export function progressOf(positionMs: number, durationMs: number | null): Progress {
	if (!durationMs) return { share: '0%', minutesLeft: null };
	const played = Math.min(positionMs, durationMs);
	return { share: `${(played / durationMs) * 100}%`, minutesLeft: Math.max(1, Math.round((durationMs - played) / minuteMs)) };
}
