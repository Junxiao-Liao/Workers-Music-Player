export const opusSampleRate = 48_000;
export const opusFrameSize = 960;
export const opusBitrate = 128_000;

export type OpusChannels = 1 | 2;

export type EncodedPackets = {
	packets: Uint8Array[];
	preSkip: number;
};

export type OpusStream = EncodedPackets & {
	channels: OpusChannels;
	frameCount: number;
};

export type OpusEncoder = {
	kind: 'native' | 'bundled';
	encode: (interleavedFrame: Float32Array<ArrayBuffer>) => Promise<void>;
	finish: () => Promise<EncodedPackets>;
	dispose: () => void;
};

export const opusHead = ({ channels, preSkip }: Pick<OpusStream, 'channels' | 'preSkip'>): Uint8Array<ArrayBuffer> => {
	const head = new Uint8Array(19);
	const view = new DataView(head.buffer);
	head.set(new TextEncoder().encode('OpusHead'));
	view.setUint8(8, 1);
	view.setUint8(9, channels);
	view.setUint16(10, preSkip, true);
	view.setUint32(12, opusSampleRate, true);
	return head;
};

export const preSkipFrom = (description: AllowSharedBufferSource): number | null => {
	const view = ArrayBuffer.isView(description)
		? new DataView(description.buffer, description.byteOffset, description.byteLength)
		: new DataView(description);
	return view.byteLength >= 19 ? view.getUint16(10, true) : null;
};
