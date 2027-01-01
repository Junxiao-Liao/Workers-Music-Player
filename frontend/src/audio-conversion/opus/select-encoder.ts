import type { CodecPreference } from '../domain';
import { isSampleAligned } from './alignment-probe';
import type { OpusChannels, OpusEncoder } from './domain';
import { createNativeEncoder, supportsNativeOpus } from './native-encoder';

const canTrustNative = async (channels: OpusChannels): Promise<boolean> => {
	try {
		return (await supportsNativeOpus(channels)) && (await isSampleAligned(createNativeEncoder(channels), channels));
	} catch {
		return false;
	}
};

export const selectEncoder = async (preference: CodecPreference, channels: OpusChannels): Promise<OpusEncoder> => {
	if (preference === 'auto' && (await canTrustNative(channels))) return createNativeEncoder(channels);
	const { createBundledEncoder } = await import('./bundled-encoder');
	return createBundledEncoder(channels);
};
