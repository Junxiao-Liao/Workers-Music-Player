import { asciiAt, readBytes, strippedFrom, unsafeToStrip, type StrippedFile } from './domain';
import { childBoxes, concatBytes, findBox, serializeBox, topLevelBoxes, type IsoBox, type LoadedBox } from './iso-boxes';

type Relocation = {
	start: number;
	end: number;
	shift: number;
};

const discardedTopLevel = new Set(['free', 'skip', 'wide', 'udta', 'meta', 'pdin']);
const gaplessMarker = new TextEncoder().encode('iTunSMPB');
const metaHeaderSize = 4;

const includesBytes = (haystack: Uint8Array, needle: Uint8Array): boolean =>
	haystack.some((_, start) => needle.every((byte, index) => haystack[start + index] === byte));

const transformChildren = (
	payload: Uint8Array<ArrayBuffer>,
	transform: (box: LoadedBox) => Uint8Array | null,
	offset = 0
): Uint8Array<ArrayBuffer> => {
	const children = childBoxes(payload, offset);
	if (!children) throw new RangeError('Malformed box');
	return concatBytes([
		payload.subarray(0, offset),
		...children.map(transform).filter((box): box is Uint8Array => box !== null)
	]);
};

const verbatim = ({ type, payload }: LoadedBox): Uint8Array => serializeBox(type, payload);

const gaplessItemsOnly = ({ type, payload }: LoadedBox): Uint8Array | null => {
	if (!includesBytes(payload, gaplessMarker)) return type === 'hdlr' ? verbatim({ type, payload }) : null;
	if (type === 'udta' || type === 'ilst') return serializeBox(type, transformChildren(payload, gaplessItemsOnly));
	if (type === 'meta') return serializeBox(type, transformChildren(payload, gaplessItemsOnly, metaHeaderSize));
	return type === '----' ? verbatim({ type, payload }) : null;
};

const withoutTags = (box: LoadedBox): Uint8Array | null => {
	if (box.type === 'udta') return gaplessItemsOnly(box);
	if (box.type === 'meta' || box.type === 'free') return null;
	return box.type === 'trak' ? serializeBox(box.type, transformChildren(box.payload, withoutTags)) : verbatim(box);
};

const relocate = (relocations: Relocation[], offset: number): number => {
	const target = relocations.find(({ start, end }) => offset >= start && offset < end);
	if (!target) throw new RangeError('Audio data lies outside the retained boxes');
	return offset + target.shift;
};

const relocateChunks = (moov: Uint8Array<ArrayBuffer>, relocations: Relocation[]): void => {
	for (const track of (childBoxes(moov) ?? []).filter(({ type }) => type === 'trak')) {
		const table = findBox(track.payload, ['mdia', 'minf', 'stbl']);
		const chunks = table && childBoxes(table)?.find(({ type }) => type === 'stco' || type === 'co64');
		if (!chunks) throw new RangeError('Missing chunk offsets');
		const view = new DataView(chunks.payload.buffer, chunks.payload.byteOffset, chunks.payload.byteLength);
		for (let index = 0; index < view.getUint32(4); index += 1) {
			if (chunks.type === 'co64') {
				const position = 8 + index * 8;
				view.setBigUint64(position, BigInt(relocate(relocations, Number(view.getBigUint64(position)))));
			} else {
				const position = 8 + index * 4;
				view.setUint32(position, relocate(relocations, view.getUint32(position)));
			}
		}
	}
};

const layOut = (boxes: IsoBox[], moov: IsoBox, moovSize: number): { ordered: IsoBox[]; relocations: Relocation[] } => {
	const retained = boxes.filter((box) => box !== moov && !discardedTopLevel.has(box.type));
	const ordered = [
		...retained.filter(({ type }) => type === 'ftyp'),
		moov,
		...retained.filter(({ type }) => type !== 'ftyp')
	];
	const relocations: Relocation[] = [];
	ordered.reduce((position, box) => {
		relocations.push({ start: box.start, end: box.start + box.size, shift: position - box.start });
		return position + (box === moov ? moovSize : box.size);
	}, 0);
	return { ordered, relocations };
};

export const stripMp4 = async (file: Blob): Promise<StrippedFile> => {
	const boxes = await topLevelBoxes(file);
	const moov = boxes?.find(({ type }) => type === 'moov');
	if (!boxes || !moov || boxes.some(({ type }) => type === 'moof')) return unsafeToStrip(file);
	try {
		const payload = await readBytes(file, moov.start + moov.headerSize, moov.size - moov.headerSize);
		const slim = serializeBox('moov', transformChildren(payload, withoutTags));
		const { ordered, relocations } = layOut(boxes, moov, slim.length);
		relocateChunks(slim.subarray(8), relocations);
		return strippedFrom(
			file,
			ordered.map((box) => (box === moov ? slim : file.slice(box.start, box.start + box.size)))
		);
	} catch {
		return unsafeToStrip(file);
	}
};

export const readMoov = async (file: Blob): Promise<Uint8Array<ArrayBuffer> | null> => {
	const moov = (await topLevelBoxes(file))?.find(({ type }) => type === 'moov');
	return moov ? readBytes(file, moov.start + moov.headerSize, moov.size - moov.headerSize) : null;
};

export const handlerType = (track: Uint8Array<ArrayBuffer>): string | null => {
	const handler = findBox(track, ['mdia', 'hdlr']);
	return handler ? asciiAt(handler, 8, 4) : null;
};
