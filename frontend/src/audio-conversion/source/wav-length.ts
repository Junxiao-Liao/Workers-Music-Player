import type { Seconds } from '../domain';
import { asciiAt, readBytes } from '../stripping/domain';

const riffHeaderSize = 12;
const chunkHeaderSize = 8;
const byteRateOffset = 8;
const unknownSizes = new Set([0, 0xffffffff]);

export const declaredWavDuration = async (file: Blob): Promise<Seconds | null> => {
	if (asciiAt(await readBytes(file, 0, 4), 0, 4) !== 'RIFF') return null;
	let byteRate = 0;
	for (let start = riffHeaderSize; start < file.size; ) {
		const header = await readBytes(file, start, chunkHeaderSize);
		if (header.length < chunkHeaderSize) return null;
		const size = new DataView(header.buffer).getUint32(4, true);
		const type = asciiAt(header, 0, 4);
		if (type === 'data') return byteRate > 0 && !unknownSizes.has(size) ? size / byteRate : null;
		if (type === 'fmt ') {
			const format = await readBytes(file, start + chunkHeaderSize, byteRateOffset + 4);
			byteRate = new DataView(format.buffer).getUint32(byteRateOffset, true);
		}
		start += chunkHeaderSize + size + (size % 2);
	}
	return null;
};
