import type { Hex, Palette } from './palettes';

export type SleeveText = { title: string; artist: string | null };

export type Plane = { left: number; top: number; width: number; height: number; fill: Hex };

export type PrintedLine = { text: string; ghost: boolean };

export type Edge = { top: number } | { bottom: number };

export type TitleBlock = {
	lines: readonly PrintedLine[];
	left: number;
	edge: Edge;
	size: number;
	leading: number;
	weight: 600 | 700;
	ink: Hex;
};

export type Byline = {
	text: string;
	left: number;
	width: number;
	edge: Edge;
	ink: Hex;
};

export type SleeveDesign = {
	paper: Hex;
	planes: readonly Plane[];
	title: TitleBlock;
	byline: Byline | null;
};

export type Layout = (text: SleeveText, palette: Palette) => SleeveDesign;
