export type Rgb = readonly [red: number, green: number, blue: number];
export type Oklab = { lightness: number; a: number; b: number };
export type Oklch = { lightness: number; chroma: number; hue: number };

const toLinear = (channel: number): number => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
const toGamma = (channel: number): number => (channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055);
const clamp = (channel: number): number => Math.min(1, Math.max(0, channel));

export const oklabOf = (rgb: Rgb): Oklab => {
	const [red, green, blue] = rgb.map((channel) => toLinear(channel / 255)) as [number, number, number];
	const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
	const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
	const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
	return {
		lightness: 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
		a: 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
		b: 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short
	};
};

export const oklchOf = ({ lightness, a, b }: Oklab): Oklch => ({ lightness, chroma: Math.hypot(a, b), hue: Math.atan2(b, a) });

export const cssOf = ({ lightness, chroma, hue }: Oklch): string => {
	const a = chroma * Math.cos(hue);
	const b = chroma * Math.sin(hue);
	const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const channels = [
		4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
		-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
		-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short
	].map((channel) => Math.round(clamp(toGamma(clamp(channel))) * 255));
	return `rgb(${channels.join(' ')})`;
};
