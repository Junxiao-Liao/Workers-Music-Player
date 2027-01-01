import { fitTitle } from './fit-title';
import type { Hex } from './palettes';
import { isEastAsian, widthOf } from './script';
import type { Byline, Edge, Layout, Plane, SleeveText } from './sleeve-design';
import { titleBlock } from './title-block';

const margin = 6.5;
const inner = 100 - 2 * margin;
const fewCharacters = 2;
const monumental = 62;

const plane = (left: number, top: number, width: number, height: number, fill: Hex): Plane => ({ left, top, width, height, fill });

const byline = ({ artist }: SleeveText, edge: Edge, ink: Hex, left = margin, width = inner): Byline | null =>
	artist ? { text: artist, left, width, edge, ink } : null;

const largestFor = (title: string, usual: number, tallest: number): number =>
	Array.from(title).length <= fewCharacters ? Math.min(monumental, tallest) : usual;

const stack: Layout = (text, { paper, ink }) => ({
	paper,
	planes: [],
	title: titleBlock(fitTitle(text.title, { width: inner, height: 74, largest: largestFor(text.title, 36, 62) }), { left: margin, top: margin }, ink),
	byline: byline(text, { bottom: margin }, ink)
});

const foot: Layout = (text, { paper, ink }) => ({
	paper,
	planes: [],
	title: titleBlock(
		fitTitle(text.title, { width: inner, height: 62, largest: largestFor(text.title, 27, 62) }),
		{ left: margin, baseline: 100 - margin },
		ink,
		{ weight: 600 }
	),
	byline: byline(text, { top: margin }, ink)
});

const field: Layout = (text, { paper, ink, band, bandInk }) => ({
	paper,
	planes: [plane(0, 0, 100, 56, band)],
	title: titleBlock(
		fitTitle(text.title, { width: inner, height: 31, largest: largestFor(text.title, 25, 31), rows: 3 }),
		{ left: margin, top: 56 + margin },
		ink
	),
	byline: byline(text, { top: margin }, bandInk)
});

const label: Layout = (text, { paper, ink, band, bandInk }) => ({
	paper: band,
	planes: [plane(margin, margin, inner, 56, paper)],
	title: titleBlock(
		fitTitle(text.title, { width: inner - 11, height: 45, largest: largestFor(text.title, 29, 45), rows: 4 }),
		{ left: margin + 5.5, top: margin + 5.5 },
		ink
	),
	byline: byline(text, { bottom: margin }, bandInk, margin + 5.5, inner - 11)
});

const spine: Layout = (text, { paper, ink, band }) => ({
	paper,
	planes: [plane(0, 0, 22, 100, band)],
	title: titleBlock(fitTitle(text.title, { width: 65, height: 74, largest: largestFor(text.title, 30, 60) }), { left: 28.5, top: margin }, ink),
	byline: byline(text, { bottom: margin }, ink, 28.5, 65)
});

const shelf: Layout = (text, { paper, ink, band, bandInk }) => ({
	paper,
	planes: [plane(0, 78, 100, 22, band)],
	title: titleBlock(
		fitTitle(text.title, { width: inner, height: 64, largest: largestFor(text.title, 31, 60), rows: 4 }),
		{ left: margin, baseline: 72 },
		ink
	),
	byline: byline(text, { bottom: margin }, bandInk)
});

const longestEcho = 7.5;

const echo: Layout = (text, palette) => {
	const width = widthOf(text.title);
	if (width > longestEcho || Array.from(text.title).length <= fewCharacters) return stack(text, palette);
	const rise = isEastAsian(text.title) ? 0.86 : 0.7;
	const size = Math.min(inner / width, 23);
	const room = inner - 11;
	const count = Math.max(2, Math.floor(room / (size * (rise + 0.26))));
	const leading = Math.min((room - rise * size) / (count - 1) / size, 1.4);
	return {
		paper: palette.paper,
		planes: [],
		title: titleBlock({ lines: [text.title], size, leading, rise }, { left: margin, top: margin }, palette.ink, {
			print: Array.from({ length: count }, (_, index) => ({ text: text.title, ghost: index < count - 1 }))
		}),
		byline: byline(text, { bottom: margin }, palette.ink)
	};
};

export const fullLayouts = { stack, foot, field, label, spine, shelf, echo } as const satisfies Record<string, Layout>;
