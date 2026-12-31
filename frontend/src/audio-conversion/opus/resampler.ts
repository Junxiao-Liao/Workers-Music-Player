export type Resampler = {
	push: (channels: Float32Array[]) => Float32Array[];
	flush: () => Float32Array[];
};

const zeroCrossings = 32;
const kaiserBeta = 9;
const passband = 0.95;

const greatestCommonDivisor = (a: number, b: number): number => (b === 0 ? a : greatestCommonDivisor(b, a % b));

const besselI0 = (x: number): number => {
	let term = 1;
	let sum = 1;
	for (let k = 1; term > sum * 1e-12; k += 1) {
		term *= (x / (2 * k)) ** 2;
		sum += term;
	}
	return sum;
};

const sinc = (x: number): number => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));

const kaiser = (x: number): number =>
	Math.abs(x) >= 1 ? 0 : besselI0(kaiserBeta * Math.sqrt(1 - x * x)) / besselI0(kaiserBeta);

const phaseFilter = (offset: number, halfWidth: number, cutoff: number): Float32Array => {
	const weights = Array.from({ length: 2 * halfWidth }, (_, tap) => {
		const distance = tap - halfWidth + 1 - offset;
		return cutoff * sinc(cutoff * distance) * kaiser(distance / halfWidth);
	});
	const gain = weights.reduce((sum, weight) => sum + weight, 0);
	return Float32Array.from(weights, (weight) => weight / gain);
};

const dotProduct = (filter: Float32Array, signal: Float32Array, start: number): number => {
	let sum = 0;
	for (let tap = 0; tap < filter.length; tap += 1) sum += (filter[tap] as number) * (signal[start + tap] as number);
	return sum;
};

const passthrough: Resampler = { push: (channels) => channels, flush: () => [] };

export const createResampler = (inputRate: number, outputRate: number, channelCount: number): Resampler => {
	if (inputRate === outputRate) return passthrough;
	const divisor = greatestCommonDivisor(inputRate, outputRate);
	const upFactor = outputRate / divisor;
	const downFactor = inputRate / divisor;
	const narrowing = Math.min(1, upFactor / downFactor);
	const halfWidth = Math.ceil(zeroCrossings / narrowing);
	const taps = 2 * halfWidth;
	const filters: Float32Array[] = [];
	const filterFor = (phase: number): Float32Array =>
		(filters[phase] ??= phaseFilter(phase / upFactor, halfWidth, narrowing * passband));

	let history = Array.from({ length: channelCount }, () => new Float32Array(halfWidth - 1));
	let historyStart = -(halfWidth - 1);
	let received = 0;
	let produced = 0;

	const firstTap = (output: number): number => Math.floor((output * downFactor) / upFactor) - halfWidth + 1;

	const producible = (available: number, limit: number): number => {
		const reachable = Math.ceil(((available - halfWidth) * upFactor) / downFactor);
		return Math.max(0, Math.min(limit, reachable) - produced);
	};

	const convolve = (buffer: Float32Array, count: number): Float32Array => {
		const output = new Float32Array(count);
		for (let index = 0; index < count; index += 1) {
			const target = produced + index;
			const filter = filterFor((target * downFactor) % upFactor);
			const base = firstTap(target) - historyStart;
			output[index] = dotProduct(filter, buffer, base);
		}
		return output;
	};

	const advance = (channels: Float32Array[], limit: number): Float32Array[] => {
		const added = channels[0]?.length ?? 0;
		const buffers = history.map((past, channel) => {
			const buffer = new Float32Array(past.length + added);
			buffer.set(past);
			buffer.set(channels[channel] ?? new Float32Array(added), past.length);
			return buffer;
		});
		const available = historyStart + (buffers[0]?.length ?? 0);
		const count = producible(available, limit);
		const output = buffers.map((buffer) => convolve(buffer, count));
		produced += count;
		const consumed = Math.max(0, Math.min(firstTap(produced), available) - historyStart);
		history = buffers.map((buffer) => buffer.slice(consumed));
		historyStart += consumed;
		return output;
	};

	return {
		push: (channels) => {
			received += channels[0]?.length ?? 0;
			return advance(channels, Infinity);
		},
		flush: () => {
			const silence = Array.from({ length: channelCount }, () => new Float32Array(taps));
			return advance(silence, Math.round((received * outputRate) / inputRate));
		}
	};
};
