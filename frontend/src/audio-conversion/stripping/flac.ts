import { asciiAt, readBytes, strippedFrom, unsafeToStrip, type StrippedFile } from './domain';
import { audioExtent, type AudioExtent } from './tag-envelope';

type MetadataBlock = {
	type: number;
	start: number;
	length: number;
	isLast: boolean;
};

const signatureSize = 4;
const blockHeaderSize = 4;
const streamInfo = 0;
const seekTable = 3;
const essentialBlocks = new Set([streamInfo, seekTable]);

const readBlocks = async (file: Blob, extent: AudioExtent): Promise<MetadataBlock[]> => {
	const blocks: MetadataBlock[] = [];
	for (let start = extent.start + signatureSize; !blocks.at(-1)?.isLast; ) {
		const header = await readBytes(file, start, blockHeaderSize);
		if (header.length < blockHeaderSize) return [];
		const view = new DataView(header.buffer);
		const word = view.getUint32(0);
		const block = { type: (word >>> 24) & 0x7f, start, length: word & 0xffffff, isLast: word >>> 31 === 1 };
		blocks.push(block);
		start += blockHeaderSize + block.length;
	}
	return blocks;
};

const blockHeader = ({ type, length }: MetadataBlock, isLast: boolean): Uint8Array<ArrayBuffer> => {
	const header = new Uint8Array(blockHeaderSize);
	new DataView(header.buffer).setUint32(0, (((isLast ? 0x80 : 0) | type) * 2 ** 24 + length) >>> 0);
	return header;
};

export const stripFlac = async (file: Blob): Promise<StrippedFile> => {
	const extent = await audioExtent(file);
	const signature = asciiAt(await readBytes(file, extent.start, signatureSize), 0, signatureSize);
	const blocks = signature === 'fLaC' ? await readBlocks(file, extent) : [];
	const last = blocks.at(-1);
	const essential = blocks.filter(({ type }) => essentialBlocks.has(type));
	if (!last || essential[0]?.type !== streamInfo) return unsafeToStrip(file);
	return strippedFrom(file, [
		signature,
		...essential.flatMap((block, index) => [
			blockHeader(block, index === essential.length - 1),
			file.slice(block.start + blockHeaderSize, block.start + blockHeaderSize + block.length)
		]),
		file.slice(last.start + blockHeaderSize + last.length, extent.end)
	]);
};
