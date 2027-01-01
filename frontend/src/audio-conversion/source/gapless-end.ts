import type { Seconds } from '../domain';
import { asciiAt, readBytes } from '../stripping/domain';
import { childBoxes, findBox } from '../stripping/iso-boxes';
import { handlerType, readMoov } from '../stripping/mp4';
import { audioExtent } from '../stripping/tag-envelope';
import type { SourceContainer } from './domain';

const infoFrameProbeSize = 256;
const gaplessEncoders = new Set(['LAME', 'Lavf', 'Lavc']);
const mpeg1Rates = [44100, 48000, 32000];
const rateDivisors: Record<number, number> = { 0: 4, 2: 2, 3: 1 };

const mp3End = async (file: Blob): Promise<Seconds | null> => {
	const { start } = await audioExtent(file);
	const frame = await readBytes(file, start, infoFrameProbeSize);
	if (frame.length < infoFrameProbeSize || frame[0] !== 0xff) return null;
	const view = new DataView(frame.buffer);
	const header = view.getUint32(0);
	const version = (header >>> 19) & 3;
	const isMpeg1 = version === 3;
	const isMono = ((header >>> 6) & 3) === 3;
	const sampleRate = (mpeg1Rates[(header >>> 10) & 3] ?? 0) / (rateDivisors[version] ?? 0);
	const tagOffset = 4 + (isMpeg1 ? (isMono ? 17 : 32) : isMono ? 9 : 17);
	if (!['Xing', 'Info'].includes(asciiAt(frame, tagOffset, 4)) || !Number.isFinite(sampleRate)) return null;
	const flags = view.getUint32(tagOffset + 4);
	if (!(flags & 1)) return null;
	const encoderOffset = tagOffset + 12 + (flags & 2 ? 4 : 0) + (flags & 4 ? 100 : 0) + (flags & 8 ? 4 : 0);
	if (!gaplessEncoders.has(asciiAt(frame, encoderOffset, 4))) return null;
	const trims = view.getUint32(encoderOffset + 20) & 0xffffff;
	const frames = view.getUint32(tagOffset + 8) * (isMpeg1 ? 1152 : 576) - (trims >>> 12) - (trims & 0xfff);
	return sampleRate > 0 && frames > 0 ? frames / sampleRate : null;
};

const editListEnd = (moov: Uint8Array<ArrayBuffer>, track: Uint8Array<ArrayBuffer>): Seconds | null => {
	const movieHeader = findBox(moov, ['mvhd']);
	const edits = findBox(track, ['edts', 'elst']);
	if (!movieHeader || !edits) return null;
	const header = new DataView(movieHeader.buffer, movieHeader.byteOffset);
	const timescale = header.getUint32(header.getUint8(0) === 1 ? 20 : 12);
	const list = new DataView(edits.buffer, edits.byteOffset);
	if (list.getUint32(4) !== 1) return null;
	const duration = list.getUint8(0) === 1 ? Number(list.getBigUint64(8)) : list.getUint32(8);
	return duration > 0 ? duration / timescale : null;
};

const mp4End = async (file: Blob): Promise<Seconds | null> => {
	const moov = await readMoov(file);
	const track = (moov ? childBoxes(moov) : null)?.find(
		({ type, payload }) => type === 'trak' && handlerType(payload) === 'soun'
	);
	return moov && track ? editListEnd(moov, track.payload) : null;
};

const oggProbeSize = 65_536;
const oggHeadProbeSize = 512;
const oggGranuleRate = 48_000;
const oggTolerance: Seconds = 0.15;

const indexOfAscii = (bytes: Uint8Array, text: string, from: number, step: 1 | -1): number => {
	const codes = [...text].map((character) => character.charCodeAt(0));
	for (let index = from; index >= 0 && index + codes.length <= bytes.length; index += step) {
		if (codes.every((code, offset) => bytes[index + offset] === code)) return index;
	}
	return -1;
};

export const opusOggEnd = async (file: Blob, packetEnd: Seconds): Promise<Seconds> => {
	const head = await readBytes(file, 0, oggHeadProbeSize);
	const tail = await readBytes(file, file.size - oggProbeSize, Math.min(file.size, oggProbeSize));
	const identification = indexOfAscii(head, 'OpusHead', 0, 1);
	const lastPage = indexOfAscii(tail, 'OggS', tail.length - 14, -1);
	if (identification < 0 || identification + 12 > head.length || lastPage < 0) return packetEnd;
	const preSkip = new DataView(head.buffer).getUint16(identification + 10, true);
	const granule = Number(new DataView(tail.buffer).getBigInt64(lastPage + 6, true));
	const end = (granule - preSkip) / oggGranuleRate;
	return end > 0 && end <= packetEnd && packetEnd - end <= oggTolerance ? end : packetEnd;
};

export const gaplessEnd = async (file: Blob, container: SourceContainer): Promise<Seconds | null> => {
	if (container === 'mp3') return mp3End(file);
	return container === 'mp4' ? mp4End(file) : null;
};
