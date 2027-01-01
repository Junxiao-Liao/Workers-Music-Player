import { tonesOfPixels, type CoverTones } from './stage-tone';

export type CoverFacts = { tones: CoverTones | null; edge: number };

const sampleEdge = 32;
const remembered = 200;

const facts = new Map<string, CoverFacts>();
const pending = new Map<string, Promise<CoverFacts | null>>();

function sample(image: HTMLImageElement): CoverTones | null {
	const canvas = document.createElement('canvas');
	canvas.width = sampleEdge;
	canvas.height = sampleEdge;
	const context = canvas.getContext('2d', { willReadFrequently: true });
	if (!context) return null;
	context.drawImage(image, 0, 0, sampleEdge, sampleEdge);
	return tonesOfPixels(context.getImageData(0, 0, sampleEdge, sampleEdge).data);
}

async function read(src: string): Promise<CoverFacts | null> {
	const image = new Image();
	image.src = src;
	try {
		await image.decode();
		const found = { tones: sample(image), edge: Math.min(image.naturalWidth, image.naturalHeight) };
		if (facts.size >= remembered) facts.clear();
		facts.set(src, found);
		return found;
	} catch {
		return null;
	} finally {
		pending.delete(src);
	}
}

export const knownCoverFacts = (src: string): CoverFacts | null => facts.get(src) ?? null;

export function readCoverFacts(src: string): Promise<CoverFacts | null> {
	const reading = pending.get(src) ?? read(src);
	pending.set(src, reading);
	return reading;
}
