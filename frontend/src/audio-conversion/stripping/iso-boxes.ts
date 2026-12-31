import { asciiAt, readBytes } from './domain';

export type IsoBox = {
	type: string;
	start: number;
	headerSize: number;
	size: number;
};

export type LoadedBox = {
	type: string;
	payload: Uint8Array<ArrayBuffer>;
};

const parseHeader = (bytes: Uint8Array<ArrayBuffer>, start: number, available: number): IsoBox | null => {
	if (bytes.length < 8) return null;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const compactSize = view.getUint32(0);
	const isLarge = compactSize === 1;
	if (isLarge && bytes.length < 16) return null;
	const headerSize = isLarge ? 16 : 8;
	const size = isLarge ? Number(view.getBigUint64(8)) : compactSize === 0 ? available : compactSize;
	return size >= headerSize && size <= available
		? { type: asciiAt(bytes, 4, 4), start, headerSize, size }
		: null;
};

export const topLevelBoxes = async (file: Blob): Promise<IsoBox[] | null> => {
	const boxes: IsoBox[] = [];
	for (let start = 0; start < file.size; ) {
		const box = parseHeader(await readBytes(file, start, 16), start, file.size - start);
		if (!box) return null;
		boxes.push(box);
		start += box.size;
	}
	return boxes;
};

export const childBoxes = (payload: Uint8Array<ArrayBuffer>, offset = 0): LoadedBox[] | null => {
	const boxes: LoadedBox[] = [];
	for (let start = offset; start < payload.length; ) {
		const box = parseHeader(payload.subarray(start, start + 16), start, payload.length - start);
		if (!box) return null;
		boxes.push({ type: box.type, payload: payload.subarray(start + box.headerSize, start + box.size) });
		start += box.size;
	}
	return boxes;
};

export const findBox = (payload: Uint8Array<ArrayBuffer>, path: string[]): Uint8Array<ArrayBuffer> | null => {
	const [type, ...rest] = path;
	if (!type) return payload;
	const candidates = (childBoxes(payload) ?? []).filter((box) => box.type === type);
	return candidates.map((box) => findBox(box.payload, rest)).find((found) => found !== null) ?? null;
};

export const concatBytes = (parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
	const joined = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
	parts.reduce((offset, part) => {
		joined.set(part, offset);
		return offset + part.length;
	}, 0);
	return joined;
};

export const serializeBox = (type: string, payload: Uint8Array): Uint8Array<ArrayBuffer> => {
	const box = new Uint8Array(8 + payload.length);
	new DataView(box.buffer).setUint32(0, box.length);
	box.set(new TextEncoder().encode(type), 4);
	box.set(payload, 8);
	return box;
};
