import type { SessionDto } from '../../api/client';
import { queryClient } from '../../queries/query-client';
import { sessionKeys } from '../../queries/session';
import { onSongChange } from '../../queries/song-changes';
import type { IntakeSong } from './file-intake';
import { waitsForIdentical } from './identical-files';
import { amendLandedFile, forgetAllLanded, forgetLanded, rememberLanded } from './landed-files';
import { laneLimits } from './lane-limits';
import { onLeavingSongs } from './leaving-songs';
import { lyricsLeftToSave, saveLateLyrics } from './late-lyrics';
import { createLane } from './upload-lanes';
import { followUploadNews } from './upload-news';
import {
	amendLandedSong,
	appendUploads,
	changeUpload,
	changeUploads,
	dropLandedSong,
	dropUploads,
	uploadById,
	uploadsHere,
	useUploadStore,
	type UploadChange
} from './upload-store';
import { convertUpload, identifyUpload, sendUpload, type UploadRun } from './upload-work';
import { isFailed, isLanded, isUnderway, restingStage, type Stage, type Upload } from './upload.type';

const running = new Map<string, AbortController>();

const settleLanded = ({ id, details }: Upload) => {
	const upload = uploadById(id);
	if (upload?.stage.kind !== 'landed') return;
	const { song } = upload.stage;
	rememberLanded(upload.libraryId, upload.file, song);
	const lyrics = lyricsLeftToSave(upload, details?.lyrics ?? null);
	if (lyrics) saveLateLyrics(song, lyrics);
};

const startRun = (work: (run: UploadRun) => Promise<void>) => async (upload: Upload) => {
	const controller = new AbortController();
	const { signal } = controller;
	const write = (change: UploadChange) => {
		if (!signal.aborted) changeUpload(upload.id, change);
	};
	running.set(upload.id, controller);
	try {
		await work({ upload, signal, write });
	} catch {
		write({ stage: { kind: 'failed', messageKey: 'upload_error_prepare', resume: { kind: 'waiting' } } });
	} finally {
		if (running.get(upload.id) === controller) running.delete(upload.id);
	}
	settleLanded(upload);
};

const nextAt = (kind: Stage['kind']) => () => {
	const uploads = uploadsHere(useUploadStore.getState());
	return uploads.find((upload) => upload.stage.kind === kind && !waitsForIdentical(upload, uploads));
};

const lanes = [
	createLane({ limit: laneLimits.identify, next: nextAt('waiting'), run: startRun(identifyUpload) }),
	createLane({ limit: laneLimits.convert, next: nextAt('identified'), run: startRun(convertUpload) }),
	createLane({ limit: laneLimits.send, next: nextAt('ready'), run: startRun(sendUpload) })
];

const isWithdrawn = (id: string) => uploadById(id) === undefined;

const stop = (id: string) => {
	running.get(id)?.abort();
	running.delete(id);
};

const stopAll = () => {
	[...running.keys()].filter((id) => !isWithdrawn(id)).forEach(stop);
};

const isBatchOver = () => !uploadsHere(useUploadStore.getState()).some(isUnderway);

const dropLandedHere = () => {
	const here = uploadsHere(useUploadStore.getState());
	dropUploads((upload) => here.includes(upload) && isLanded(upload));
};

export function addSongs(songs: readonly IntakeSong[]) {
	const { libraryId } = useUploadStore.getState();
	if (!libraryId || songs.length === 0) return;
	if (isBatchOver()) dropLandedHere();
	appendUploads(
		songs.map(({ file, lyrics }) => ({
			id: crypto.randomUUID(),
			libraryId,
			file,
			lyricsFile: lyrics,
			originalSha256: null,
			details: null,
			cover: null,
			stage: { kind: 'waiting' }
		}))
	);
}

const resumed = ({ stage }: Upload): Partial<Upload> => (stage.kind === 'failed' && stage.resume ? { stage: stage.resume } : {});

export const retryUpload = (id: string) => changeUpload(id, resumed);

export function retryFailed() {
	const here = uploadsHere(useUploadStore.getState());
	changeUploads((upload) => here.includes(upload), resumed);
}

export function removeUpload(id: string) {
	if (uploadById(id)?.stage.kind !== 'sending') stop(id);
	dropUploads((upload) => upload.id === id);
}

export function removeFailed() {
	const here = uploadsHere(useUploadStore.getState());
	dropUploads((upload) => here.includes(upload) && isFailed(upload));
}

export function clearFinished() {
	if (isBatchOver() && !uploadsHere(useUploadStore.getState()).some(isFailed)) dropLandedHere();
}

function followLibrary() {
	const session = queryClient.getQueryData<SessionDto>(sessionKeys.session);
	const libraryId = session?.activeTenantId ?? null;
	if (!session) {
		stopAll();
		forgetAllLanded();
		useUploadStore.setState({ libraryId, uploads: [] });
	} else if (libraryId !== useUploadStore.getState().libraryId) {
		stopAll();
		useUploadStore.setState(({ uploads }) => ({ libraryId, uploads: uploads.map((upload) => ({ ...upload, stage: restingStage(upload.stage) })) }));
	}
}

const warnBeforeUnload = (event: BeforeUnloadEvent) => {
	if (useUploadStore.getState().uploads.some(isUnderway) || [...running.keys()].some(isWithdrawn)) event.preventDefault();
};

useUploadStore.subscribe(() => lanes.forEach((advance) => advance()));
queryClient.getQueryCache().subscribe(({ type, query }) => {
	if (query.queryKey[0] === sessionKeys.session[0] && (type === 'updated' || type === 'removed')) followLibrary();
});
onSongChange((change) => {
	if (change.kind === 'saved') {
		amendLandedSong(change.song);
		amendLandedFile(change.song);
	} else {
		dropLandedSong(change.songId);
		forgetLanded(change.songId);
	}
});
followUploadNews();
onLeavingSongs(clearFinished);
followLibrary();
window.addEventListener('beforeunload', warnBeforeUnload);
