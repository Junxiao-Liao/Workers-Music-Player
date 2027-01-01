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

export type Stage =
	| ActiveStage
	| { kind: 'landed'; song: TrackDto; found: boolean }
	| { kind: 'failed'; messageKey: string; resume: ActiveStage | null; outdated?: boolean };

export type UploadCover = { image: Blob; chosen: boolean };

export type Upload = {
	id: string;
	libraryId: string;
	file: File;
	lyricsFile: string | null;
	originalSha256: string | null;
	details: SongDetails | null;
	cover: UploadCover | null;
	coverRemoved: boolean;
	stage: Stage;
	approved: boolean;
};

export const isLanded = ({ stage }: Upload): boolean => stage.kind === 'landed';
export const isFailed = ({ stage }: Upload): boolean => stage.kind === 'failed';
export const isUnusable = ({ stage }: Upload): boolean => stage.kind === 'failed' && !stage.resume;
export const isUnderway = (upload: Upload): boolean => !isLanded(upload) && !isFailed(upload);
export const needsApproval = (upload: Upload): boolean => isUnderway(upload) && !upload.approved;
export const isAdding = (upload: Upload): boolean => isUnderway(upload) && upload.approved;

export const landedSongs = (uploads: readonly Upload[]): TrackDto[] =>
	uploads.flatMap(({ stage }) => (stage.kind === 'landed' ? [stage.song] : []));

export const restingStage = (stage: Stage): Stage => {
	if (stage.kind === 'identifying') return { kind: 'waiting' };
	if (stage.kind === 'converting') return { kind: 'identified' };
	return stage.kind === 'sending' ? { kind: 'ready', payload: stage.payload } : stage;
};
