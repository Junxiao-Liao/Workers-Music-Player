import { cssOf, oklabOf, oklchOf, type Oklab, type Rgb } from './oklab';

export type StageTone = string;
export type MountColour = string;

const stageLightness = 0.222;
const chromaShare = 0.6;
const chromaLimit = 0.034;
const hueFamilies = 12;
const greyChroma = 0.012;
const greyMount = '#e6ddca';
const opaque = 200;
const neighbourShare = 0.5;
const commonWarmth = { families: [1, 2], share: 0.4 };

const between = (low: number, high: number, value: number): number => Math.min(high, Math.max(low, value));

const saturate = (colour: Oklab): MountColour => {
	const { lightness, chroma, hue } = oklchOf(colour);
	return chroma < greyChroma ? greyMount : cssOf({ lightness: between(0.4, 0.56, lightness), chroma: between(0.075, 0.115, chroma * 1.4), hue });
};

const settle = (colour: Oklab): StageTone => {
	const { chroma, hue } = oklchOf(colour);
	return cssOf({ lightness: stageLightness, chroma: Math.min(chromaLimit, chroma * chromaShare), hue });
};

export const toneOfHex = (hex: `#${string}`): StageTone =>
	settle(oklabOf([1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)) as [number, number, number]));

type Family = Oklab & { weight: number };

const weightOf = ({ lightness, a, b }: Oklab): number => Math.sqrt(Math.hypot(a, b)) * (1 - 0.4 * Math.abs(lightness - 0.5)) + 0.002;

const familyOf = (colour: Oklab): number => Math.floor(((oklchOf(colour).hue / (2 * Math.PI) + 1) % 1) * hueFamilies) % hueFamilies;

const pixelsOf = (data: Uint8ClampedArray): readonly Rgb[] =>
	Array.from({ length: data.length / 4 }, (_, index) => index * 4)
		.filter((offset) => (data[offset + 3] ?? 0) >= opaque)
		.map((offset) => [data[offset] ?? 0, data[offset + 1] ?? 0, data[offset + 2] ?? 0]);

export type CoverTones = { stage: StageTone; mount: MountColour };

export function tonesOfPixels(data: Uint8ClampedArray): CoverTones | null {
	const families = new Map<number, Family>();
	for (const colour of pixelsOf(data).map(oklabOf)) {
		const key = familyOf(colour);
		const weight = weightOf(colour);
		const { weight: total, lightness, a, b } = families.get(key) ?? { weight: 0, lightness: 0, a: 0, b: 0 };
		families.set(key, { weight: total + weight, lightness: lightness + colour.lightness * weight, a: a + colour.a * weight, b: b + colour.b * weight });
	}
	const presenceOf = (key: number): number => {
		const wrapped = (key + hueFamilies) % hueFamilies;
		return (families.get(wrapped)?.weight ?? 0) * (commonWarmth.families.includes(wrapped) ? commonWarmth.share : 1);
	};
	const pull = (key: number): number => presenceOf(key) + neighbourShare * Math.max(presenceOf(key - 1), presenceOf(key + 1));
	const [main] = [...families].sort(([left], [right]) => pull(right) - pull(left)).map(([, family]) => family);
	if (!main) return null;
	const colour = { lightness: main.lightness / main.weight, a: main.a / main.weight, b: main.b / main.weight };
	return { stage: settle(colour), mount: saturate(colour) };
}
