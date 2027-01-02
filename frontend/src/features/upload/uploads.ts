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
	isWithin,
	uploadById,
	uploadsIn,
	useUploadStore,
	type UploadChange,
	type UploadScope
} from './upload-store';
import { convertUpload, identifyUpload, sendUpload, type UploadRun } from './upload-work';
import { isFailed, isLanded, isUnderway, type Stage, type Upload } from './upload.type';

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
	const { uploads } = useUploadStore.getState();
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

const isOver = (scope: UploadScope) => !uploadsIn(scope)(useUploadStore.getState()).some(isUnderway);

const dropWithin = (scope: UploadScope, unwanted: (upload: Upload) => boolean) => dropUploads((upload) => isWithin(scope)(upload) && unwanted(upload));

export function addSongs(libraryId: string, songs: readonly IntakeSong[]) {
	if (songs.length === 0) return;
	if (isOver(undefined)) dropWithin(undefined, isLanded);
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

export const retryFailed = (scope: UploadScope) => changeUploads(isWithin(scope), resumed);

export function removeUpload(id: string) {
	if (uploadById(id)?.stage.kind !== 'sending') stop(id);
	dropUploads((upload) => upload.id === id);
}

export const removeFailed = (scope: UploadScope) => dropWithin(scope, isFailed);

export function clearFinished(scope?: UploadScope) {
	if (isOver(scope) && !uploadsIn(scope)(useUploadStore.getState()).some(isFailed)) dropWithin(scope, isLanded);
}

function endWithSession() {
	if (queryClient.getQueryData(sessionKeys.session) || useUploadStore.getState().uploads.length === 0) return;
	stopAll();
	forgetAllLanded();
	useUploadStore.setState({ uploads: [] });
}

const warnBeforeUnload = (event: BeforeUnloadEvent) => {
	if (useUploadStore.getState().uploads.some(isUnderway) || [...running.keys()].some(isWithdrawn)) event.preventDefault();
};

useUploadStore.subscribe(() => lanes.forEach((advance) => advance()));
queryClient.getQueryCache().subscribe(({ type, query }) => {
	if (query.queryKey[0] === sessionKeys.session[0] && (type === 'updated' || type === 'removed')) endWithSession();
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
onLeavingSongs(() => clearFinished());
window.addEventListener('beforeunload', warnBeforeUnload);
