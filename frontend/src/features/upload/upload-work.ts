import type { ConversionFailure, ConversionFailureKind, SongIdentity } from '../../audio-conversion';
import { errorKeyOf } from '../../domain/error-key';
import { trackNumberOrNull, yearOrNull, type SongDetails } from '../../domain/song-details';
import { showToast } from '../../ui';
import { translate } from '../../i18n';
import { deleteSong } from '../../queries/trackMutations';
import { addSong, findCopy, hasNoCopy, hasSpaceFor, isAlreadyHere, type SongCopy } from '../../queries/uploads';
import { identicalFiles } from './identical-files';
import { uploadById, useUploadStore, type UploadChange } from './upload-store';
import { isLanded, type ActiveStage, type Payload, type Stage, type Upload } from './upload.type';

export type UploadRun = {
	upload: Upload;
	signal: AbortSignal;
	write: (change: UploadChange) => void;
};

const largestUploadBytes = 100_000_000;

const conversionErrors: Partial<Record<ConversionFailureKind, string>> = {
	'unsupported-format': 'upload_error_unsupported',
	'corrupt-audio': 'upload_error_damaged',
	outdated: 'upload_error_outdated'
};

const failedPreparation = (kind: ConversionFailureKind, resume: ActiveStage): Stage => {
	const messageKey = conversionErrors[kind];
	return { kind: 'failed', messageKey: messageKey ?? 'upload_error_prepare', resume: messageKey ? null : resume, outdated: kind === 'outdated' };
};

type Attempt = { ok: true } | { ok: false; failure: ConversionFailure };

const withSecondChance = async <Result extends Attempt>(attempt: () => Promise<Result>): Promise<Result> => {
	const first = await attempt();
	return !first.ok && first.failure.kind === 'unexpected' ? attempt() : first;
};

const titleFrom = (file: File) => file.name.replace(/\.[^.]+$/, '');

const detailsFor = ({ file, lyricsFile }: Upload, { tags }: SongIdentity): SongDetails => ({
	title: tags.title ?? titleFrom(file),
	artistNames: tags.artists,
	album: tags.album,
	trackNumber: trackNumberOrNull(tags.trackNumber),
	year: yearOrNull(tags.year),
	genre: tags.genre,
	lyrics: lyricsFile ?? tags.lyrics
});

const stageForCopy = (copy: SongCopy, otherwise: ActiveStage): Stage => {
	if (copy.kind === 'here') return { kind: 'landed', song: copy.song, found: true };
	return copy.kind === 'elsewhere' ? { kind: 'ready', payload: { kind: 'copy', durationMs: copy.durationMs } } : otherwise;
};

const copyOf = (originalSha256: string, { upload, signal }: UploadRun): Promise<SongCopy> =>
	findCopy(originalSha256, { libraryId: upload.libraryId, signal }).catch((): SongCopy => ({ kind: 'none' }));

const hasLandedCopy = (upload: Upload): boolean => identicalFiles(upload, useUploadStore.getState().uploads).some(isLanded);

export async function identifyUpload(run: UploadRun): Promise<void> {
	const { upload, signal, write } = run;
	write({ stage: { kind: 'identifying' } });
	const { identifySong } = await import('../../audio-conversion');
	const result = await withSecondChance(() => identifySong(upload.file, { signal }));
	if (!result.ok) {
		write({ stage: failedPreparation(result.failure.kind, { kind: 'waiting' }) });
		return;
	}
	const { originalSha256, cover } = result.song;
	write((current) =>
		current.details
			? { originalSha256 }
			: { originalSha256, details: detailsFor(current, result.song), cover: cover && cover.blob }
	);
	write({ stage: stageForCopy(await copyOf(originalSha256, run), { kind: 'identified' }) });
}

export async function convertUpload(run: UploadRun): Promise<void> {
	const { upload, signal, write } = run;
	write({ stage: { kind: 'converting', fraction: 0 } });
	if (upload.originalSha256 && hasLandedCopy(upload)) {
		const stage = stageForCopy(await copyOf(upload.originalSha256, run), { kind: 'identified' });
		if (stage.kind !== 'identified') return write({ stage });
	}
	const { convertSong } = await import('../../audio-conversion');
	const result = await withSecondChance(() =>
		convertSong(upload.file, { signal, onProgress: ({ fraction }) => write({ stage: { kind: 'converting', fraction } }) })
	);
	write({
		stage: result.ok
			? { kind: 'ready', payload: { kind: 'audio', file: result.song.file, sha256: result.song.sha256, durationMs: result.song.duration * 1000 } }
			: failedPreparation(result.failure.kind, { kind: 'identified' })
	});
}

const refusal = async (payload: Payload, { cover, libraryId }: Upload, signal: AbortSignal): Promise<string | null> => {
	if (payload.kind === 'copy') return null;
	if (payload.file.size > largestUploadBytes) return 'upload_error_too_large';
	return (await hasSpaceFor(payload.file.size + (cover?.size ?? 0), { libraryId, signal })) ? null : 'upload_error_space';
};

async function send({ upload, signal, write }: UploadRun, originalSha256: string, details: SongDetails, prepared: Payload): Promise<Stage> {
	const { libraryId, cover } = upload;
	const copy = await findCopy(originalSha256, { libraryId, signal });
	if (copy.kind === 'here') return stageForCopy(copy, { kind: 'identified' });
	if (copy.kind === 'none' && prepared.kind === 'copy') return { kind: 'identified' };
	const payload: Payload = copy.kind === 'elsewhere' ? { kind: 'copy', durationMs: copy.durationMs } : prepared;
	write({ stage: { kind: 'sending', payload } });
	const messageKey = await refusal(payload, upload, signal);
	if (messageKey) return { kind: 'failed', messageKey, resume: { kind: 'ready', payload } };
	const song = await addSong(
		{ libraryId, originalSha256, details, durationMs: payload.durationMs, cover, audio: payload.kind === 'audio' ? payload : null },
		signal
	);
	return { kind: 'landed', song, found: false };
}

const stageAfter = (error: unknown, payload: Payload): Stage => {
	if (hasNoCopy(error) && payload.kind === 'copy') return { kind: 'identified' };
	if (isAlreadyHere(error)) return { kind: 'ready', payload };
	return { kind: 'failed', messageKey: errorKeyOf(error, 'upload_error_send'), resume: { kind: 'ready', payload } };
};

const isWithdrawn = (upload: Upload) =>
	uploadById(upload.id) === undefined && identicalFiles(upload, useUploadStore.getState().uploads).length === 0;

async function takeBackWithdrawn(upload: Upload, stage: Stage): Promise<void> {
	if (stage.kind !== 'landed' || stage.found || !isWithdrawn(upload)) return;
	await deleteSong(stage.song).catch(() => showToast(translate('track_delete_error'), { tone: 'error' }));
}

export async function sendUpload(run: UploadRun): Promise<void> {
	const { originalSha256, details, stage } = run.upload;
	if (stage.kind !== 'ready' || !originalSha256 || !details) return;
	const { payload } = stage;
	run.write({ stage: { kind: 'sending', payload } });
	try {
		const sent = await send(run, originalSha256, details, payload);
		run.write({ stage: sent });
		await takeBackWithdrawn(run.upload, sent);
	} catch (error) {
		run.write({ stage: stageAfter(error, payload) });
	}
}
