import type { SessionDto } from '../../api/client';
import { translate } from '../../i18n';
import type { SongDetails } from '../../domain/song-details';
import { queryClient } from '../../queries/query-client';
import { sessionKeys } from '../../queries/session';
import { refreshSongViews } from '../../queries/trackMutations';
import { usePlayerStore } from '../../stores/player/player-store';
import { showToast } from '../../ui';
import type { IntakeSong } from './file-intake';
import { createLane } from './upload-lanes';
import { appendUploads, changeUpload, changeUploads, dropUploads, editUploadWithId, uploadById, uploadsHere, useUploadStore, type UploadChange } from './upload-store';
import { convertUpload, identifyUpload, sendUpload, type UploadRun } from './upload-work';
import { isAdding, isFailed, isLanded, isUnderway, landedSongs, needsApproval, restingStage, type Stage, type Upload, type UploadCover } from './upload.type';

const running = new Map<string, AbortController>();

const refreshGapMs = 5_000;

let pageOpen = false;
let refreshedAt = 0;

const announceWhenDone = () => {
	const uploads = uploadsHere(useUploadStore.getState());
	if (pageOpen || uploads.some(isAdding)) return;
	const added = landedSongs(uploads.filter(({ stage }) => stage.kind === 'landed' && !stage.found));
	const failed = uploads.filter((upload) => isFailed(upload) && upload.approved).length;
	if (failed > 0) showToast(translate('upload_some_failed', { count: failed }), { tone: 'error' });
	else if (added.length > 0) {
		const play = { label: translate('upload_play_now'), onAction: () => usePlayerStore.getState().playTracks(added) };
		showToast(translate('upload_finished', { count: added.length }), { action: play });
	}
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
		announceWhenDone();
	}
};

const nextAt = (kind: Stage['kind'], also: (upload: Upload) => boolean = () => true) => () =>
	uploadsHere(useUploadStore.getState()).find((upload) => upload.stage.kind === kind && also(upload));

const land = async (run: UploadRun) => {
	await sendUpload(run);
	const finished = !uploadsHere(useUploadStore.getState()).some(isAdding);
	if (!finished && Date.now() - refreshedAt < refreshGapMs) return;
	refreshedAt = Date.now();
	refreshSongViews();
};

const lanes = [
	createLane({ next: nextAt('waiting'), run: startRun(identifyUpload) }),
	createLane({ next: nextAt('identified'), run: startRun(convertUpload) }),
	createLane({ next: nextAt('ready', ({ approved, id }) => approved && id !== useUploadStore.getState().editedId), run: startRun(land) })
];

const stop = (id: string) => {
	running.get(id)?.abort();
	running.delete(id);
};

const stopAll = () => {
	for (const id of [...running.keys()]) stop(id);
};

export function addSongs(songs: readonly IntakeSong[]) {
	const { libraryId } = useUploadStore.getState();
	if (!libraryId) return;
	appendUploads(
		songs.map(({ file, lyrics }) => ({
			id: crypto.randomUUID(),
			libraryId,
			file,
			lyricsFile: lyrics,
			originalSha256: null,
			details: null,
			cover: null,
			coverRemoved: false,
			stage: { kind: 'waiting' },
			approved: false
		}))
	);
}

export function attachLyrics(id: string, lyrics: string) {
	const upload = uploadById(id);
	if (upload) changeUpload(id, { lyricsFile: lyrics, details: upload.details && { ...upload.details, lyrics } });
}

export function editUpload(id: string, details: SongDetails, cover: UploadCover | null, coverRemoved: boolean) {
	changeUpload(id, { details, cover, coverRemoved });
}

export function approveUploads() {
	const { libraryId } = useUploadStore.getState();
	changeUploads(
		(upload) => upload.libraryId === libraryId && needsApproval(upload),
		() => ({ approved: true })
	);
}

export function retryUpload(id: string) {
	const stage = uploadById(id)?.stage;
	if (stage?.kind === 'failed' && stage.resume) changeUpload(id, { stage: stage.resume });
}

export function removeUpload(id: string) {
	stop(id);
	dropUploads((upload) => upload.id === id);
}

function dropFinished() {
	const here = uploadsHere(useUploadStore.getState());
	if (!here.some(isAdding)) dropUploads((upload) => here.includes(upload) && isLanded(upload));
}

export function openUploadPage() {
	pageOpen = true;
	return () => {
		pageOpen = false;
		editUploadWithId(null);
		dropFinished();
	};
}

function followLibrary() {
	const session = queryClient.getQueryData<SessionDto>(sessionKeys.session);
	const libraryId = session?.activeTenantId ?? null;
	if (!session) {
		stopAll();
		useUploadStore.setState({ libraryId, uploads: [], editedId: null });
	} else if (libraryId !== useUploadStore.getState().libraryId) {
		stopAll();
		changeUploads(
			() => true,
			({ stage }) => ({ stage: restingStage(stage) })
		);
		useUploadStore.setState({ libraryId });
	}
}

const warnBeforeUnload = (event: BeforeUnloadEvent) => {
	if (useUploadStore.getState().uploads.some(isUnderway)) event.preventDefault();
};

useUploadStore.subscribe(() => lanes.forEach((advance) => advance()));
queryClient.getQueryCache().subscribe(({ type, query }) => {
	if (query.queryKey[0] === sessionKeys.session[0] && (type === 'updated' || type === 'removed')) followLibrary();
});
followLibrary();
window.addEventListener('beforeunload', warnBeforeUnload);
