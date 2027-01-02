import type { Db } from '../db';
import { createActivityRepository, type ActivityRepository } from '../storage/activity.repository';
import { createObjectStore, type ObjectStore } from '../storage/object-store';
import type { ActivityEntry, ByteCount, Editor, ObjectKey, Sha256Hex, StorableFile, StorageEnv } from '../storage/storage.type';
import type { Id } from '../shared/shared.type';
import { createId } from '../shared/id';
import { createLibraryCatalog, libraryNotFound, type LibraryCatalog } from '../libraries/library-catalog.repository';
import type { Viewer } from '../tenants/library-scope';
import { ApiError, apiError } from '../http/api-error';
import { decodeTrackCursor, encodeTrackCursor } from './track-cursor';
import type { CreateTrackInput, FinalizeTrackInput, LyricsInput, TrackQuery, UpdateTrackInput } from './tracks.dto';
import type { TracksRepository } from './tracks.repository';
import { createTracksRepository } from './tracks.repository';
import type { LyricsStatus, TrackDto, TrackListPage } from './tracks.type';
import { resolveRangeHeader, type ByteRange } from './stream-range';
import { Lrc } from 'lrc-kit';

const MAX_UPLOAD_BYTES = 100_000_000;
const MAX_COVER_BYTES = 10 * 1024 * 1024;

const SUPPORTED_MIME_TYPES = new Set([
	'audio/mpeg',
	'audio/mp4',
	'audio/mp3',
	'audio/flac',
	'audio/x-flac',
	'audio/wav',
	'audio/wave',
	'audio/x-wav',
	'audio/x-pn-wav',
	'audio/aac',
	'audio/x-m4a'
]);

const SUPPORTED_COVER_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const COVER_MIME_TO_EXT: Record<string, string> = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp'
};

const MIME_TO_EXT: Record<string, string> = {
	'audio/mpeg': 'mp3',
	'audio/mp4': 'm4a',
	'audio/mp3': 'mp3',
	'audio/flac': 'flac',
	'audio/x-flac': 'flac',
	'audio/wav': 'wav',
	'audio/wave': 'wav',
	'audio/x-wav': 'wav',
	'audio/x-pn-wav': 'wav',
	'audio/aac': 'aac',
	'audio/x-m4a': 'm4a'
};

const EXT_TO_MIME: Record<string, string> = {
	mp3: 'audio/mpeg',
	mp4: 'audio/mp4',
	m4a: 'audio/mp4',
	m4b: 'audio/mp4',
	flac: 'audio/flac',
	wav: 'audio/wav',
	aac: 'audio/aac'
};

export type TrackStreamResult =
	| { type: 'full'; object: R2ObjectBody; totalSize: number }
	| { type: 'range'; object: R2ObjectBody; range: ByteRange; totalSize: number }
	| { type: 'unsatisfiable'; totalSize: number };

export type TracksService = {
	listTracks(input: ListServiceInput): Promise<TrackListPage>;
	getTrack(trackId: Id<'track'>, tenantId: Id<'tenant'>): Promise<TrackDto | null>;
	createTrack(input: CreateTrackServiceInput): Promise<TrackDto>;
	getCover(input: StreamInput): Promise<R2ObjectBody>;
	finalizeTrack(input: FinalizeServiceInput): Promise<TrackDto>;
	updateTrack(input: UpdateTrackServiceInput): Promise<TrackDto>;
	setLyrics(input: SetLyricsServiceInput): Promise<TrackDto>;
	clearLyrics(trackId: Id<'track'>, tenantId: Id<'tenant'>): Promise<TrackDto>;
	setCover(input: SetCoverServiceInput): Promise<TrackDto>;
	softDeleteTrack(input: DeleteTrackServiceInput): Promise<void>;
	getStream(input: StreamInput): Promise<TrackStreamResult>;
};

export type UploadFile = {
	type: string;
	size: number;
	name: string;
	stream(): ReadableStream;
	arrayBuffer(): Promise<ArrayBuffer>;
};

export type StreamedAudio = {
	stream: ReadableStream<Uint8Array>;
	contentType: string;
	sizeBytes: ByteCount;
	sha256: Sha256Hex;
};

export type UploadedAudio = { kind: 'file'; file: UploadFile } | ({ kind: 'stream' } & StreamedAudio);

type StorableAudio = StorableFile & { hash: string };

export type ListServiceInput = {
	viewer: Viewer;
	query: TrackQuery;
};

export type CreateTrackServiceInput = {
	tenantId: Id<'tenant'>;
	uploader: Editor;
	audio: UploadedAudio;
	coverFile?: UploadFile | undefined;
	originalSha256?: Sha256Hex | undefined;
	metadata: CreateTrackInput;
};

export type DeleteTrackServiceInput = {
	trackId: Id<'track'>;
	tenantId: Id<'tenant'>;
	actorId: Id<'user'>;
};

export type FinalizeServiceInput = {
	trackId: Id<'track'>;
	tenantId: Id<'tenant'>;
	input: FinalizeTrackInput;
};

export type UpdateTrackServiceInput = {
	trackId: Id<'track'>;
	tenantId: Id<'tenant'>;
	input: UpdateTrackInput;
};

export type SetLyricsServiceInput = {
	trackId: Id<'track'>;
	tenantId: Id<'tenant'>;
	input: LyricsInput;
};

export type SetCoverServiceInput = {
	trackId: Id<'track'>;
	tenantId: Id<'tenant'>;
	editor: Editor;
	coverFile: UploadFile | null;
};

export type StreamInput = {
	trackId: Id<'track'>;
	tenantId: Id<'tenant'>;
	rangeHeader?: string | undefined;
};

export type TracksServiceDependencies = {
	tracksRepository: TracksRepository;
	libraryCatalog: Pick<LibraryCatalog, 'find'>;
	store: ObjectStore;
	activity: ActivityRepository;
	r2: R2Bucket;
	now?: () => Date;
	computeHash?: (buffer: ArrayBuffer) => Promise<string>;
};

export function createTracksService(deps: TracksServiceDependencies): TracksService {
	const now = deps.now ?? (() => new Date());
	const computeHash = deps.computeHash ?? defaultComputeHash;

	const storableAudio = (hash: string, extension: string, file: Pick<StorableFile, 'contentType' | 'sizeBytes' | 'content'>): StorableAudio => ({
		...file,
		kind: 'audio',
		key: `audio/${hash}.${extension}` as ObjectKey,
		hash
	});

	const streamedAudioOf = ({ stream, contentType: declared, sizeBytes, sha256 }: StreamedAudio): StorableAudio => {
		const contentType = resolveContentType({ type: declared, name: '' });
		return storableAudio(sha256, MIME_TO_EXT[contentType] ?? 'bin', { contentType, sizeBytes, content: { kind: 'stream', stream, sha256 } });
	};

	const audioFileOf = async (file: UploadFile): Promise<StorableAudio> => {
		const contentType = resolveContentType(file);
		if (file.size === 0) {
			throw apiError(400, 'upload_missing', 'Audio file is empty.');
		}
		const bytes = await file.arrayBuffer();
		const extension = MIME_TO_EXT[contentType] ?? (getExt(file.name) || 'bin');
		return storableAudio(await computeHash(bytes), extension, { contentType, sizeBytes: bytes.byteLength, content: { kind: 'buffer', bytes } });
	};

	const coverFileOf = async (file: UploadFile): Promise<StorableFile> => {
		const contentType = resolveCoverContentType(file);
		if (file.size > MAX_COVER_BYTES) {
			throw apiError(413, 'payload_too_large', 'Cover image exceeds maximum size of 10 MB.');
		}
		if (file.size === 0) {
			throw apiError(400, 'upload_missing', 'Cover image is empty.');
		}
		const bytes = await file.arrayBuffer();
		const hash = await computeHash(bytes);
		return {
			kind: 'cover',
			key: `covers/${hash}.${COVER_MIME_TO_EXT[contentType]}` as ObjectKey,
			contentType,
			sizeBytes: bytes.byteLength,
			content: { kind: 'buffer', bytes }
		};
	};

	const storeSong = async (input: CreateTrackServiceInput, title: string): Promise<TrackDto> => {
		if (sizeOf(input.audio) > MAX_UPLOAD_BYTES) {
			throw apiError(413, 'payload_too_large', 'Upload exceeds maximum size of 100 MB.');
		}
		const audio = input.audio.kind === 'file' ? await audioFileOf(input.audio.file) : streamedAudioOf(input.audio);
		const cover = input.coverFile ? await coverFileOf(input.coverFile) : null;
		return deps.store.keep({
			editor: input.uploader,
			files: cover ? [audio, cover] : [audio],
			use: ([audioR2Key, coverR2Key]) =>
				deps.tracksRepository.createTrack({
					id: createId<'track'>('trk_'),
					tenantId: input.tenantId,
					uploaderId: input.uploader.id,
					title,
					artistNames: input.metadata.artistNames,
					album: input.metadata.album ?? null,
					contentType: audio.contentType,
					sizeBytes: audio.sizeBytes,
					audioHash: audio.hash,
					originalSha256: input.originalSha256 ?? null,
					audioR2Key: audioR2Key!,
					coverR2Key: coverR2Key ?? null,
					now: now()
				})
		});
	};

	const record = (entry: ActivityEntry): Promise<void> =>
		deps.activity.record([entry], now()).catch((error) => console.error('Storage activity was not recorded', error));

	return {
		listTracks: async (input) => {
			const libraryId = input.query.libraryId as Id<'tenant'> | undefined;
			if (libraryId && !(await deps.libraryCatalog.find({ viewer: input.viewer, libraryId }))) throw libraryNotFound();

			const page = await deps.tracksRepository.listTracks({
				viewer: input.viewer,
				libraryId,
				q: input.query.q || undefined,
				includePending: input.query.includePending,
				sort: input.query.sort,
				limit: input.query.limit,
				after: input.query.cursor ? decodeTrackCursor(input.query.cursor, input.query) : undefined
			});

			return {
				items: page.items,
				nextCursor: page.next ? encodeTrackCursor(input.query, page.next) : null
			};
		},

		getTrack: async (trackId, tenantId) => {
			return deps.tracksRepository.findById(trackId, tenantId);
		},

		createTrack: async (input) => {
			const title = input.metadata.title || titleOf(input.audio);
			const entry = {
				actorId: input.uploader.id,
				tenantId: input.tenantId,
				title,
				sizeBytes: sizeOf(input.audio)
			};
			try {
				const track = await storeSong(input, title);
				await record({ ...entry, kind: 'upload', trackId: track.id, reason: null });
				return track;
			} catch (error) {
				await record({
					...entry,
					kind: 'failure',
					trackId: null,
					reason: error instanceof ApiError ? error.code : 'internal_error'
				});
				throw error;
			}
		},

		finalizeTrack: async (input) => {
			const track = await deps.tracksRepository.findRowById(input.trackId, input.tenantId);
			if (!track) {
				throw apiError(404, 'track_not_found', 'Track not found.');
			}

			if (track.status === 'ready') {
				throw apiError(409, 'track_already_finalized', 'Track has already been finalized.');
			}

			const r2Object = await deps.r2.head(track.audioR2Key);
			if (!r2Object) {
				throw apiError(400, 'upload_missing', 'Audio file not found in storage. Please re-upload.');
			}

			const lyricsLrc = input.input.lyricsLrc ?? null;
			const lyricsStatus = parseLyricsStatus(lyricsLrc);
			const now_ = now();

			return deps.tracksRepository.finalizeTrack({
				trackId: input.trackId,
				tenantId: input.tenantId,
				durationMs: input.input.durationMs,
				lyricsLrc,
				lyricsStatus,
				trackNumber: input.input.trackNumber ?? null,
				genre: input.input.genre ?? null,
				year: input.input.year ?? null,
				now: now_
			});
		},

		updateTrack: async (input) => {
			const existing = await deps.tracksRepository.findRowById(input.trackId, input.tenantId);
			if (!existing) {
				throw apiError(404, 'track_not_found', 'Track not found.');
			}

			return deps.tracksRepository.updateTrack({
				trackId: input.trackId,
				tenantId: input.tenantId,
				patch: input.input,
				now: now()
			});
		},

		setLyrics: async (input) => {
			const existing = await deps.tracksRepository.findRowById(input.trackId, input.tenantId);
			if (!existing) {
				throw apiError(404, 'track_not_found', 'Track not found.');
			}

			const lyricsStatus = parseLyricsStatus(input.input.lyricsLrc);

			return deps.tracksRepository.setLyrics({
				trackId: input.trackId,
				tenantId: input.tenantId,
				lyricsLrc: input.input.lyricsLrc,
				lyricsStatus,
				now: now()
			});
		},

		clearLyrics: async (trackId, tenantId) => {
			const existing = await deps.tracksRepository.findRowById(trackId, tenantId);
			if (!existing) {
				throw apiError(404, 'track_not_found', 'Track not found.');
			}

			return deps.tracksRepository.clearLyrics(trackId, tenantId, now());
		},

		setCover: async ({ trackId, tenantId, editor, coverFile }) => {
			const existing = await deps.tracksRepository.findRowById(trackId, tenantId);
			if (!existing) {
				throw apiError(404, 'track_not_found', 'Track not found.');
			}
			const attach = async (key: ObjectKey | null) => {
				const updated = await deps.tracksRepository.setCover(trackId, tenantId, key, now());
				if (!updated) throw apiError(404, 'track_not_found', 'Track not found.');
				return updated;
			};
			const track = coverFile
				? await deps.store.keep({
						editor,
						files: [await coverFileOf(coverFile)],
						use: ([key]) => attach(key!)
					})
				: await attach(null);
			if (existing.coverR2Key) {
				await deps.store
					.free([existing.coverR2Key as ObjectKey])
					.catch((error) => console.error('Replaced cover left for the daily cleanup', error));
			}
			return track;
		},

		softDeleteTrack: async ({ trackId, tenantId, actorId }) => {
			const deleted = await deps.tracksRepository.softDelete(trackId, tenantId, now());
			if (!deleted) {
				throw apiError(404, 'track_not_found', 'Track not found.');
			}
			await record({
				kind: 'delete',
				actorId,
				tenantId,
				trackId,
				title: deleted.title,
				sizeBytes: deleted.sizeBytes,
				reason: null
			});
		},

		getCover: async (input) => {
			const track = await deps.tracksRepository.findRowById(input.trackId, input.tenantId);
			if (!track?.coverR2Key) {
				throw apiError(404, 'cover_not_found', 'Cover image not found.');
			}

			const object = await deps.r2.get(track.coverR2Key);
			if (!object) {
				throw apiError(404, 'cover_not_found', 'Cover image not found.');
			}

			return object;
		},

		getStream: async (input) => {
			const track = await deps.tracksRepository.findRowById(input.trackId, input.tenantId);
			if (!track) {
				throw apiError(404, 'track_not_found', 'Track not found.');
			}

			if (track.status !== 'ready') {
				throw apiError(404, 'track_not_ready', 'Track is not ready for streaming.');
			}

			const totalSize = track.sizeBytes;
			const resolution = resolveRangeHeader(input.rangeHeader, totalSize);
			if (resolution.type === 'unsatisfiable') return { type: 'unsatisfiable', totalSize };

			const r2Options: R2GetOptions = {};
			if (resolution.type === 'satisfiable') {
				r2Options.range = {
					offset: resolution.range.offset,
					length: resolution.range.length
				};
			}

			const object = await deps.r2.get(track.audioR2Key, r2Options);
			if (!object) {
				throw apiError(404, 'track_not_found', 'Audio file not found.');
			}

			if (resolution.type === 'satisfiable') {
				return { type: 'range', object, range: resolution.range, totalSize };
			}
			return { type: 'full', object, totalSize };
		}
	};
}

export function createTracksServiceForDb(db: Db, env: StorageEnv): TracksService {
	return createTracksService({
		tracksRepository: createTracksRepository(db),
		libraryCatalog: createLibraryCatalog(db),
		store: createObjectStore({ db, env }),
		activity: createActivityRepository(db),
		r2: env.R2
	});
}

async function defaultComputeHash(buffer: ArrayBuffer): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', buffer);
	return bufferToHex(new Uint8Array(digest));
}

function bufferToHex(bytes: Uint8Array): string {
	let hex = '';
	for (let i = 0; i < bytes.length; i++) {
		hex += bytes[i]!.toString(16).padStart(2, '0');
	}
	return hex;
}

function getExt(name: string): string {
	const i = name.lastIndexOf('.');
	return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

function resolveCoverContentType(file: UploadFile): string {
	if (SUPPORTED_COVER_MIME_TYPES.has(file.type)) return file.type;
	throw apiError(
		415,
		'unsupported_media_type',
		`Cover image format ${file.type || 'unknown'} is not supported.`
	);
}

function resolveContentType(file: Pick<UploadFile, 'type' | 'name'>): string {
	const type = file.type.split(';')[0]!.trim().toLowerCase();
	if (SUPPORTED_MIME_TYPES.has(type)) return type;
	if (file.type && file.type !== 'application/octet-stream') {
		throw apiError(
			415,
			'unsupported_media_type',
			`Audio format ${file.type} is not supported.`
		);
	}
	const ext = getExt(file.name);
	if (ext in EXT_TO_MIME) return EXT_TO_MIME[ext]!;
	throw apiError(
		415,
		'unsupported_media_type',
		`Audio format ${file.type || 'unknown'} is not supported.`
	);
}

const sizeOf = (audio: UploadedAudio): ByteCount => (audio.kind === 'file' ? audio.file.size : audio.sizeBytes);

const titleOf = (audio: UploadedAudio): string => (audio.kind === 'file' ? deriveTitleFromFilename(audio.file.name) : 'Untitled');

function deriveTitleFromFilename(filename: string): string {
	const dotIndex = filename.lastIndexOf('.');
	return dotIndex > 0 ? filename.slice(0, dotIndex) : filename;
}

function parseLyricsStatus(lyricsLrc: string | null): LyricsStatus {
	if (!lyricsLrc || lyricsLrc.trim().length === 0) return 'none';

	const lrc = Lrc.parse(lyricsLrc);

	if (lrc.lyrics.length > 0) return 'synced';

	const metadataRe = /^\[[A-Za-z]+:[^\]]*\]$/;
	const lines = lyricsLrc.split('\n');
	let hasValidText = false;
	let hasBracketOnlyLines = false;

	for (const rawLine of lines) {
		const line = rawLine.trim();
		if (line.length === 0) continue;
		if (metadataRe.test(line)) continue;

		const bracketEnd = line.indexOf(']');
		if (line.startsWith('[') && bracketEnd >= 0) {
			const afterBracket = line.slice(bracketEnd + 1).trim();
			if (afterBracket.length === 0) {
				hasBracketOnlyLines = true;
				continue;
			}
		}
		hasValidText = true;
	}

	if (hasValidText) return 'plain';
	if (hasBracketOnlyLines) return 'invalid';
	return 'none';
}
