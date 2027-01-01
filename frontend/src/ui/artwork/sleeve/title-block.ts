import type { FittedTitle } from './fit-title';
import type { Hex } from './palettes';
import type { PrintedLine, TitleBlock } from './sleeve-design';
import { isEastAsian } from './script';

const baselineShift = 0.375;

type Placement = { left: number; top: number } | { left: number; baseline: number };

const widestBearing = 1.9;
const accentRise = 0.16;
const accentedCapital = /[À-ÖØ-ÞĀĂĆČĎĒĚĞĪŁŃŇŌŐŘŚŞŠŤŪŮŰŹŻŽ]/;

const sideBearing = (lines: readonly string[], size: number): number => Math.min(widestBearing, (lines.some(isEastAsian) ? 0.04 : 0.055) * size);

const solid = (lines: readonly string[]): readonly PrintedLine[] => lines.map((text) => ({ text, ghost: false }));

export function titleBlock(
	{ lines, size, leading, rise }: FittedTitle,
	placement: Placement,
	ink: Hex,
	{ weight = 700, print = solid(lines) }: { weight?: 600 | 700; print?: readonly PrintedLine[] } = {}
): TitleBlock {
	const aboveLetters = leading / 2 + baselineShift - rise - (accentedCapital.test(lines[0] ?? '') ? accentRise : 0);
	const belowLetters = leading / 2 - baselineShift - (lines.some(isEastAsian) ? 0.12 : 0);
	return {
		lines: print,
		left: placement.left - sideBearing(lines, size),
		edge: 'top' in placement ? { top: placement.top - aboveLetters * size } : { bottom: 100 - placement.baseline - belowLetters * size },
		size,
		leading,
		weight,
		ink
	};
}
