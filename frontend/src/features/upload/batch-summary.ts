import { addedSongs, isFailed, isLanded, isOutdated, isRetriable, isUnderway, landedStages, type Stage, type Upload } from './upload.type';

export type BatchPhase = 'adding' | 'failed' | 'done';

export type BatchSummary = {
	phase: BatchPhase;
	total: number;
	position: number;
	fraction: number;
	sendingOnly: boolean;
	failed: number;
	retriable: number;
	outdated: boolean;
	added: number;
	present: number;
	lead: Upload;
};

const shareDone = (stage: Stage): number => {
	switch (stage.kind) {
		case 'waiting':
			return 0;
		case 'identifying':
			return 0.02;
		case 'identified':
			return 0.06;
		case 'converting':
			return 0.06 + stage.fraction * 0.64;
		case 'ready':
			return 0.7;
		case 'sending':
			return 0.95;
		case 'landed':
		case 'failed':
			return 1;
	}
};

const phaseOf = (underway: number, failed: number): BatchPhase => {
	if (underway > 0) return 'adding';
	return failed > 0 ? 'failed' : 'done';
};

const leadIn: Record<BatchPhase, (uploads: readonly Upload[]) => Upload | undefined> = {
	adding: (uploads) => uploads.find((upload) => isUnderway(upload) && upload.details) ?? uploads.find(isUnderway),
	failed: (uploads) => uploads.find(isFailed),
	done: (uploads) => uploads.find(isLanded)
};

export function summaryOf(uploads: readonly Upload[]): BatchSummary | null {
	const count = (matches: (upload: Upload) => boolean) => uploads.filter(matches).length;
	const [underway, failed, total] = [count(isUnderway), count(isFailed), uploads.length];
	const phase = phaseOf(underway, failed);
	const lead = leadIn[phase](uploads);
	if (!lead) return null;
	return {
		phase,
		total,
		position: total - underway + 1,
		fraction: uploads.reduce((sum, { stage }) => sum + shareDone(stage), 0) / total,
		sendingOnly: uploads.filter(isUnderway).every(({ stage }) => stage.kind === 'sending'),
		failed,
		retriable: count(isRetriable),
		outdated: uploads.some(isOutdated),
		added: addedSongs(uploads).length,
		present: landedStages(uploads).filter(({ found }) => found).length,
		lead
	};
}
