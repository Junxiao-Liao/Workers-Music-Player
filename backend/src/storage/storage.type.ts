import type { BackendBindings } from '../app.type';
import type { Brand, Id, Iso8601 } from '../shared/shared.type';
import type { Viewer } from '../tenants/library-scope';

export type ObjectKey = Brand<string, 'object_key'>;
export type Sha256Hex = Brand<string, 'sha256_hex'>;
export type ByteCount = number;

export type ObjectKind = 'audio' | 'cover';

export type StorageEnv = Pick<BackendBindings, 'R2' | 'STORAGE_LIMIT_BYTES'>;

export type Editor = Viewer;

export type FileContent = { kind: 'buffer'; bytes: ArrayBuffer } | { kind: 'stream'; stream: ReadableStream<Uint8Array>; sha256: Sha256Hex };

export type StorableFile = {
	kind: ObjectKind;
	key: ObjectKey;
	contentType: string;
	sizeBytes: ByteCount;
	content: FileContent;
};

export type FreedObject = {
	key: ObjectKey;
	sizeBytes: ByteCount;
};

export type ActivityKind = 'upload' | 'delete' | 'restore' | 'purge' | 'failure';

export type ActivityEntry = {
	kind: ActivityKind;
	actorId: Id<'user'> | null;
	tenantId: Id<'tenant'> | null;
	trackId: Id<'track'> | null;
	title: string | null;
	sizeBytes: ByteCount | null;
	reason: string | null;
};

export type LibraryRef = {
	id: Id<'tenant'>;
	name: string;
	isDeleted: boolean;
};

export type StorageActivityDto = {
	id: Id<'activity'>;
	kind: ActivityKind;
	username: string | null;
	library: LibraryRef | null;
	trackId: Id<'track'> | null;
	title: string | null;
	sizeBytes: ByteCount | null;
	reason: string | null;
	createdAt: Iso8601;
};

export type TrashedSongDto = {
	id: Id<'track'>;
	title: string;
	artistNames: string[];
	album: string | null;
	coverUrl: string | null;
	library: LibraryRef;
	sizeBytes: ByteCount;
	deletedAt: Iso8601;
	purgeAt: Iso8601;
};

export type LibraryUsageDto = LibraryRef & {
	songCount: number;
	usedBytes: ByteCount;
};

export type LargestSongDto = {
	id: Id<'track'>;
	title: string;
	artistNames: string[];
	album: string | null;
	coverUrl: string | null;
	library: LibraryRef;
	sizeBytes: ByteCount;
};

export type StorageSummaryDto = {
	usedBytes: ByteCount;
	limitBytes: ByteCount;
	songCount: number;
	trashCount: number;
	unassignedBytes: ByteCount;
	libraries: LibraryUsageDto[];
	largestSongs: LargestSongDto[];
};

export type Page<TItem> = {
	items: TItem[];
	nextCursor: string | null;
};

export type UploadSpaceDto = {
	fits: boolean;
};

export type DuplicateDto = {
	inLibrary: { trackId: Id<'track'>; title: string } | null;
	reusable: { durationMs: number | null; sizeBytes: ByteCount } | null;
};
