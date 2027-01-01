import type { TrackDto } from '../../api/client';
import type { SongDetails } from '../../domain/song-details';

export type Payload = { kind: 'audio'; file: File; sha256: string; durationMs: number } | { kind: 'copy'; durationMs: number };

export type ActiveStage =
	| { kind: 'waiting' }
	| { kind: 'identifying' }
	| { kind: 'identified' }
	| { kind: 'converting'; fraction: number }
	| { kind: 'ready'; payload: Payload }
	| { kind: 'sending'; payload: Payload };

export type FailedStage = { kind: 'failed'; messageKey: string; resume: ActiveStage | null; outdated?: boolean };
export type LandedStage = { kind: 'landed'; song: TrackDto; found: boolean };

export type Stage = ActiveStage | LandedStage | FailedStage;

export type Upload = {
	id: string;
	libraryId: string;
	file: File;
	lyricsFile: string | null;
	originalSha256: string | null;
	details: SongDetails | null;
	cover: Blob | null;
	stage: Stage;
};

export const isLanded = ({ stage }: Upload): boolean => stage.kind === 'landed';
export const isFailed = ({ stage }: Upload): boolean => stage.kind === 'failed';
export const isRetriable = ({ stage }: Upload): boolean => stage.kind === 'failed' && stage.resume !== null;
export const isUnusable = ({ stage }: Upload): boolean => stage.kind === 'failed' && stage.resume === null;
export const isOutdated = ({ stage }: Upload): boolean => stage.kind === 'failed' && stage.outdated === true;
export const isUnderway = (upload: Upload): boolean => !isLanded(upload) && !isFailed(upload);

export const landedStages = (uploads: readonly Upload[]): LandedStage[] =>
	uploads.flatMap(({ stage }) => (stage.kind === 'landed' ? [stage] : []));

export const landedSongs = (uploads: readonly Upload[]): TrackDto[] => [
	...new Map(landedStages(uploads).map(({ song }) => [song.id, song])).values()
];

export const addedSongs = (uploads: readonly Upload[]): TrackDto[] =>
	landedStages(uploads).flatMap(({ song, found }) => (found ? [] : [song]));

export const restingStage = (stage: Stage): Stage => {
	if (stage.kind === 'identifying') return { kind: 'waiting' };
	if (stage.kind === 'converting') return { kind: 'identified' };
	return stage.kind === 'sending' ? { kind: 'ready', payload: stage.payload } : stage;
};
