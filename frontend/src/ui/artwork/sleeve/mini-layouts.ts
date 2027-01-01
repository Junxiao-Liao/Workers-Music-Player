import type { fullLayouts } from './full-layouts';
import { fitTitle, type FittedTitle } from './fit-title';
import type { Hex } from './palettes';
import { isEastAsian } from './script';
import type { Layout, Plane, TitleBlock } from './sleeve-design';
import { titleBlock } from './title-block';

type Area = { top: number; bottom: number; left?: number; width?: number };

const left = 8;
const width = 84;
const wholeWordSize = 12.5;
const sheet: Area = { top: 9, bottom: 91 };

const fitMini = (title: string, { top, bottom, width: room = width }: Area): FittedTitle => {
	const eastAsian = isEastAsian(title);
	const height = bottom - top + 2;
	return fitTitle(title, {
		width: room,
		height,
		largest: Math.min(Array.from(title).length <= 2 ? 64 : 44, height),
		smallest: Math.min(eastAsian ? 21 : 18, height / 2.1),
		wholeWordFrom: wholeWordSize,
		rows: eastAsian ? 3 : 4
	});
};

const printed = (title: string, area: Area, ink: Hex, resting: 'high' | 'low' = 'high'): TitleBlock => {
	const fitted = fitMini(title, area);
	const edge = resting === 'low' || fitted.lines.length === 1 ? { baseline: area.bottom } : { top: area.top };
	return titleBlock(fitted, { left: area.left ?? left, ...edge }, ink);
};

const plane = (planeLeft: number, top: number, planeWidth: number, height: number, fill: Hex): Plane => ({
	left: planeLeft,
	top,
	width: planeWidth,
	height,
	fill
});

const stack: Layout = ({ title }, { paper, ink }) => ({ paper, planes: [], title: printed(title, sheet, ink), byline: null });

const foot: Layout = ({ title }, { paper, ink }) => ({ paper, planes: [], title: printed(title, sheet, ink, 'low'), byline: null });

const field: Layout = ({ title }, { paper, ink, band }) => ({
	paper,
	planes: [plane(0, 0, 100, 26, band)],
	title: printed(title, { top: 34, bottom: 92 }, ink),
	byline: null
});

const label: Layout = ({ title }, { paper, ink, band }) => ({
	paper,
	planes: [plane(0, 76, 100, 24, band)],
	title: printed(title, { top: 8, bottom: 68 }, ink),
	byline: null
});

const spine: Layout = ({ title }, { paper, ink, band }) => ({
	paper,
	planes: [plane(0, 0, 8, 100, band)],
	title: printed(title, { ...sheet, left: 14, width: 80 }, ink),
	byline: null
});

const shelf: Layout = ({ title }, { paper, ink, band }) => ({
	paper,
	planes: [plane(0, 86, 100, 14, band)],
	title: printed(title, { top: 9, bottom: 79 }, ink, 'low'),
	byline: null
});

const echo: Layout = (text, palette) => {
	const fitted = fitMini(text.title, sheet);
	const { lines, size, leading, rise } = fitted;
	const rows = Math.floor((sheet.bottom - sheet.top + 2 - rise * size) / (leading * size)) + 1;
	const copies = Math.floor(rows / lines.length);
	if (copies < 2) return stack(text, palette);
	const solid = lines.length === 1 ? copies - 1 : 0;
	const print = Array.from({ length: copies }, (_, copy) => lines.map((line) => ({ text: line, ghost: copy !== solid }))).flat();
	return {
		paper: palette.paper,
		planes: [],
		title: titleBlock(fitted, { left, top: sheet.top }, palette.ink, { print }),
		byline: null
	};
};

export const miniLayouts: Readonly<Record<keyof typeof fullLayouts, Layout>> = { stack, foot, field, label, spine, shelf, echo };
