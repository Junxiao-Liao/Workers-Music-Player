import { ConversionError, failingAs, type CodecPreference, type Seconds, type Verification } from './domain';
import { opusSampleRate } from './opus/domain';
import { measureSignal } from './signal-level';
import { decodeBlocks } from './source/decode';
import type { PlanarBlock, SourceAudio } from './source/domain';
import { openSource } from './source/open-source';

const outputTolerance: Seconds = 0.001;
const audibleLevel = 0.001;
const levelRatioLimit = 2;

const sourceTolerance = (declared: Seconds): Seconds => Math.max(0.25, declared * 0.01);

const rejectUnless = (condition: boolean, kind: 'corrupt-audio' | 'verification-failed', detail: string): void => {
	if (!condition) throw new ConversionError(kind, detail);
};

export const assertSourceComplete = ({ declaredDuration }: SourceAudio, decoded: Seconds): void =>
	rejectUnless(
		decoded > 0 &&
			(declaredDuration === null || Math.abs(decoded - declaredDuration) <= sourceTolerance(declaredDuration)),
		'corrupt-audio',
		`Decoded ${decoded.toFixed(3)} s of ${declaredDuration?.toFixed(3) ?? 'an unknown number of'} s`
	);

export const assertSameLength = ({ duration }: SourceAudio, kept: Seconds): void =>
	rejectUnless(
		Math.abs(kept - duration) <= sourceTolerance(duration),
		'verification-failed',
		`Expected ${duration.toFixed(3)} s, kept ${kept.toFixed(3)} s`
	);

const measureBlocks = async (blocks: AsyncIterable<PlanarBlock>, onPosition: (position: Seconds) => void) => {
	const signal = measureSignal();
	let duration = 0;
	for await (const { channels, sampleRate } of blocks) {
		signal.add(channels);
		duration += (channels[0]?.length ?? 0) / sampleRate;
		onPosition(duration);
	}
	return { duration, rootMeanSquare: signal.rootMeanSquare() };
};

const decodeOutput = async (output: SourceAudio, preference: CodecPreference, end: Seconds) => {
	if (preference === 'auto' && output.canDecode) return decodeBlocks(output, end);
	const { decodeOpusBundled } = await import('./opus/bundled-decode');
	return decodeOpusBundled(output.track, end);
};

const levelsMatch = (expected: number, actual: number): boolean =>
	expected < audibleLevel || (actual < expected * levelRatioLimit && actual > expected / levelRatioLimit);

export const verifyConverted = (
	blob: Blob,
	expected: { frameCount: number; rootMeanSquare: number },
	preference: CodecPreference,
	onFraction: (fraction: number) => void
): Promise<Seconds> =>
	failingAs('verification-failed', async () => {
		const duration = expected.frameCount / opusSampleRate;
		const output = await openSource(blob);
		try {
			const measured = await measureBlocks(await decodeOutput(output, preference, duration), (position) =>
				onFraction(position / duration)
			);
			rejectUnless(
				Math.abs(output.duration - duration) <= outputTolerance &&
					Math.abs(measured.duration - duration) <= outputTolerance,
				'verification-failed',
				`Expected ${duration} s, container has ${output.duration} s, decoded ${measured.duration} s`
			);
			rejectUnless(
				levelsMatch(expected.rootMeanSquare, measured.rootMeanSquare),
				'verification-failed',
				'The converted audio does not match the source level'
			);
			return duration;
		} finally {
			output.dispose();
		}
	});

export const verifyKept = async (
	blob: Blob,
	onFraction: (fraction: number) => void
): Promise<{ duration: Seconds; verification: Verification }> => {
	const source = await openSource(blob);
	try {
		if (!source.canDecode) {
			assertSourceComplete(source, source.duration);
			return { duration: source.duration, verification: 'structure-only' };
		}
		const { duration } = await measureBlocks(decodeBlocks(source, source.duration), (position) =>
			onFraction(position / source.duration)
		);
		assertSourceComplete(source, duration);
		return { duration, verification: 'decoded' };
	} finally {
		source.dispose();
	}
};
