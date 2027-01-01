export type SignalMatch = {
	lag: number;
	correlation: number;
};

const correlate = (reference: Float32Array, candidate: Float32Array, start: number, length: number, lag: number) => {
	let cross = 0;
	let referenceEnergy = 0;
	let candidateEnergy = 0;
	for (let index = start; index < start + length; index += 1) {
		const a = reference[index] ?? 0;
		const b = candidate[index + lag] ?? 0;
		cross += a * b;
		referenceEnergy += a * a;
		candidateEnergy += b * b;
	}
	return cross / Math.sqrt(referenceEnergy * candidateEnergy || 1);
};

export const matchSignal = (
	reference: Float32Array,
	candidate: Float32Array,
	start: number,
	length = 24_000,
	radius = 1500
): SignalMatch =>
	Array.from({ length: 2 * radius + 1 }, (_, index) => index - radius)
		.map((lag) => ({ lag, correlation: correlate(reference, candidate, start, length, lag) }))
		.reduce((best, match) => (match.correlation > best.correlation ? match : best));

export const levelOf = (signal: Float32Array, start: number, length: number): number =>
	Math.sqrt(signal.subarray(start, start + length).reduce((sum, value) => sum + value * value, 0) / length);
