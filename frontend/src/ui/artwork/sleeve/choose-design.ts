import { fullLayouts } from './full-layouts';
import { miniLayouts } from './mini-layouts';
import { inverted, palettes, type Palette } from './palettes';
import type { SleeveDesign, SleeveText } from './sleeve-design';

export type SleeveCut = 'full' | 'mini';

type LayoutName = keyof typeof fullLayouts;

type Edition = { layout: LayoutName; palette: Palette };

const layoutNames = Object.keys(fullLayouts) as readonly LayoutName[];
const invertible: ReadonlySet<LayoutName> = new Set(['field', 'label', 'spine', 'shelf']);
const remembered = 800;

const scramble = (value: number): number => {
	const first = Math.imul(value ^ (value >>> 15), 2246822519);
	const second = Math.imul(first ^ (first >>> 13), 3266489917);
	return (second ^ (second >>> 16)) >>> 0;
};

const hashOf = (text: string): number =>
	scramble(Array.from(text).reduce((hash, character) => Math.imul(hash ^ (character.codePointAt(0) ?? 0), 16777619), 2166136261));

const pick = <Item>(items: readonly Item[], seed: number): Item => items[seed % items.length] as Item;

const identityOf = (title: string): string => title.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

const editionOf = (title: string): Edition => {
	const hash = hashOf(`sleeve 27955 ${identityOf(title)}`);
	const layout = pick(layoutNames, hash >>> 9);
	const palette = pick(palettes, hash);
	return { layout, palette: invertible.has(layout) && (hash >>> 20) % 2 === 1 ? inverted(palette) : palette };
};

const compose = (text: SleeveText, cut: SleeveCut): SleeveDesign => {
	const { layout, palette } = editionOf(text.title);
	return (cut === 'full' ? fullLayouts : miniLayouts)[layout](text, palette);
};

const designs = new Map<string, SleeveDesign>();

export function sleeveDesign(text: SleeveText, cut: SleeveCut): SleeveDesign {
	const key = `${cut}\n${text.title}\n${text.artist ?? ''}`;
	const known = designs.get(key);
	if (known) return known;
	if (designs.size >= remembered) designs.clear();
	const design = compose(text, cut);
	designs.set(key, design);
	return design;
}

export const sleevePaper = (title: string): Palette['paper'] => editionOf(title).palette.paper;
