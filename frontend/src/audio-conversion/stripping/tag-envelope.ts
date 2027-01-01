import { asciiAt, readBytes } from './domain';

export type AudioExtent = {
	start: number;
	end: number;
};

const id3HeaderSize = 10;
const id3v1Size = 128;
const apeFooterSize = 32;
const lyrics3FooterSize = 15;

const syncsafe = (bytes: Uint8Array, offset: number): number =>
	bytes.subarray(offset, offset + 4).reduce((value, byte) => (value << 7) | (byte & 0x7f), 0);

const leadingId3Size = async (file: Blob, start: number): Promise<number> => {
	const header = await readBytes(file, start, id3HeaderSize);
	if (header.length < id3HeaderSize || asciiAt(header, 0, 3) !== 'ID3') return 0;
	const footerSize = (header[5] ?? 0) & 0x10 ? id3HeaderSize : 0;
	return id3HeaderSize + syncsafe(header, 6) + footerSize;
};

const trailingTagSize = async (file: Blob, end: number): Promise<number> => {
	const tail = await readBytes(file, end - id3v1Size, Math.min(end, id3v1Size));
	if (tail.length < id3v1Size) return 0;
	if (asciiAt(tail, 0, 3) === 'TAG') return id3v1Size;
	const apeOffset = tail.length - apeFooterSize;
	if (asciiAt(tail, apeOffset, 8) === 'APETAGEX') {
		const view = new DataView(tail.buffer, apeOffset);
		const hasHeader = (view.getUint32(20, true) & 0x80000000) !== 0;
		return view.getUint32(12, true) + (hasHeader ? apeFooterSize : 0);
	}
	const lyricsOffset = tail.length - lyrics3FooterSize;
	if (asciiAt(tail, lyricsOffset + 6, 9) === 'LYRICS200') {
		return Number.parseInt(asciiAt(tail, lyricsOffset, 6), 10) + lyrics3FooterSize;
	}
	return 0;
};

const skipLeading = async (file: Blob, start: number): Promise<number> => {
	const size = await leadingId3Size(file, start);
	return size > 0 ? skipLeading(file, start + size) : start;
};

const skipTrailing = async (file: Blob, start: number, end: number): Promise<number> => {
	const size = await trailingTagSize(file, end);
	return size > 0 && end - size > start ? skipTrailing(file, start, end - size) : end;
};

export const audioExtent = async (file: Blob): Promise<AudioExtent> => {
	const start = await skipLeading(file, 0);
	return { start, end: await skipTrailing(file, start, file.size) };
};
