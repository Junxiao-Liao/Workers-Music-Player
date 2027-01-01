import { wordsOfTitle, type Word } from './phrases';
import { isEastAsian, widthOf } from './script';

export type FittedTitle = {
	lines: readonly string[];
	size: number;
	leading: number;
	rise: number;
};

export type TitleFrame = {
	width: number;
	height: number;
	largest: number;
	smallest?: number;
	wholeWordFrom?: number;
	rows?: number;
};

type Piece = { text: string; width: number; inkWidth: number };

const typeset = { latin: { leading: 0.98, rise: 0.7, last: 0.92 }, eastAsian: { leading: 1.1, rise: 0.86, last: 0.96 } } as const;
const orphanPenalty = 0.6;
const extraRowGain = 1.04;
const trailingLink = /^(and|the|of|a|an|in|to|for|with|&|\/|-|–|—)\s*$/i;
const bisections = 12;
const smallestWholeWord = 0.32;
const fewestWords = 2;
const slack = 0.01;

const measure = (text: string): Piece => ({ text, width: widthOf(text), inkWidth: widthOf(text.trimEnd()) });

const join = (left: Piece, right: Piece): Piece => ({
	text: left.text + right.text,
	width: left.width + right.width,
	inkWidth: left.width + right.inkWidth
});

const totalOf = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);
const widestOf = (pieces: readonly Piece[]): number => Math.max(...pieces.map(({ inkWidth }) => inkWidth));

const rowsWithin = (pieces: readonly Piece[], limit: number): number =>
	pieces.reduce(
		({ rows, used }, { width, inkWidth }) => (rows > 0 && used + inkWidth <= limit ? { rows, used: used + width } : { rows: rows + 1, used: width }),
		{ rows: 0, used: 0 }
	).rows;

const fill = (pieces: readonly Piece[], limit: number): readonly Piece[] =>
	pieces.reduce<readonly Piece[]>((lines, piece) => {
		const line = lines.at(-1);
		return line && line.width + piece.inkWidth <= limit ? [...lines.slice(0, -1), join(line, piece)] : [...lines, piece];
	}, []);

const narrowest = (pieces: readonly Piece[], rows: number, widest: number, whole: number): readonly Piece[] => {
	const bisect = (low: number, high: number, steps: number): number => {
		if (steps === 0) return high;
		const middle = (low + high) / 2;
		return rowsWithin(pieces, middle) <= rows ? bisect(low, middle, steps - 1) : bisect(middle, high, steps - 1);
	};
	return fill(pieces, bisect(widest, whole + slack, bisections) + slack);
};

const lettersIn = (line: string): number => line.match(/[\p{L}\p{N}]/gu)?.length ?? 0;

const hasOrphan = (lines: readonly Piece[]): boolean => lines.length > 1 && lines.some(({ text }) => isEastAsian(text) && lettersIn(text) === 1);

const fitPieces = (pieces: readonly Piece[], { width, height, largest, rows = 5 }: TitleFrame): FittedTitle => {
	const { leading, rise, last } = pieces.some(({ text }) => isEastAsian(text)) ? typeset.eastAsian : typeset.latin;
	const widest = widestOf(pieces);
	const whole = totalOf(pieces.map((piece) => piece.width));
	const candidate = (rowCount: number): { lines: readonly Piece[]; size: number; score: number } => {
		const lines = narrowest(pieces, rowCount, widest, whole);
		const size = Math.min(largest, width / widestOf(lines), height / ((lines.length - 1) * leading + last));
		return { lines, size, score: size * (hasOrphan(lines) ? orphanPenalty : 1) };
	};
	const { lines, size } = Array.from({ length: Math.min(rows, pieces.length) }, (_, index) => candidate(index + 1)).reduce((best, next) =>
		next.score > best.score * extraRowGain ? next : best
	);
	return { lines: lines.map(({ text }) => text.trim()), size, leading, rise };
};

const withoutTrailingLinks = (words: readonly Word[]): readonly Word[] =>
	words.length > fewestWords && trailingLink.test(words.at(-1)?.join('') ?? '') ? withoutTrailingLinks(words.slice(0, -1)) : words;

const openingWithin = (words: readonly Word[], capacity: number): readonly Word[] => {
	const ends = words.reduce<readonly number[]>((sums, word) => [...sums, (sums.at(-1) ?? 0) + widthOf(word.join(''))], []);
	const beyond = ends.findIndex((end) => end > capacity);
	return beyond < 0 ? words : withoutTrailingLinks(words.slice(0, Math.max(fewestWords, beyond)));
};

export const fitTitle = (title: string, frame: TitleFrame): FittedTitle => {
	const { smallest = 0, width, height, largest, rows = 5, wholeWordFrom = largest * smallestWholeWord } = frame;
	const words = wordsOfTitle(title, width / wholeWordFrom);
	if (smallest === 0) return fitPieces(words.flat().map(measure), frame);
	const floor = Math.min(smallest, width / widestOf(words.slice(0, fewestWords).flat().map(measure)));
	const roomiestRows = Math.min(rows, Math.floor(height / (floor * typeset.latin.leading)) + 1);
	const shorten = (kept: readonly Word[]): FittedTitle => {
		const fitted = fitPieces(kept.flat().map(measure), frame);
		return fitted.size >= floor - slack || kept.length <= fewestWords ? fitted : shorten(withoutTrailingLinks(kept.slice(0, -1)));
	};
	return shorten(openingWithin(words, (roomiestRows * width) / floor));
};
