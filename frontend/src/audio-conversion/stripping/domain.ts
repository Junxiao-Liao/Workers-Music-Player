import type { TagStripping } from '../domain';

export type StrippedFile = {
	blob: Blob;
	tagStripping: TagStripping;
};

export const unsafeToStrip = (file: Blob): StrippedFile => ({ blob: file, tagStripping: 'unsafe-for-format' });

export const strippedFrom = (file: Blob, parts: BlobPart[]): StrippedFile => {
	const blob = new Blob(parts, { type: file.type });
	return blob.size < file.size
		? { blob, tagStripping: 'stripped' }
		: { blob: file, tagStripping: 'nothing-to-strip' };
};

export const readBytes = async (file: Blob, start: number, length: number): Promise<Uint8Array<ArrayBuffer>> =>
	new Uint8Array(await file.slice(Math.max(0, start), Math.max(0, start + length)).arrayBuffer());

export const asciiAt = (bytes: Uint8Array, offset: number, length: number): string =>
	String.fromCharCode(...bytes.subarray(offset, offset + length));
