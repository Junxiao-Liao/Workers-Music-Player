const eastAsian = /[\u3005-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef\u{20000}-\u{323af}]/u;

export const isEastAsian = (text: string): boolean => eastAsian.test(text);

const latinAdvances =
	'<@IPNaT>AANN@D@GNNNNNNNNNNAANNNI]SRQSONTTFLSKYTTQTROMSQaRQOAGANLNMOJOLBLN??M?]NLOODICNKZLKJCDCN';
const unlistedLetter = 0.68;
const unlistedSymbol = 1.05;
const wideAdvances: Readonly<Record<string, number>> = {
	æ: 0.9,
	Æ: 0.95,
	œ: 0.95,
	Œ: 1,
	ø: 0.58,
	Ø: 0.72,
	ß: 0.62,
	ı: 0.29,
	ł: 0.33,
	'’': 0.31,
	'‘': 0.31,
	'“': 0.52,
	'”': 0.52,
	'–': 0.6,
	'—': 0.95,
	'…': 0.98
};

const baseLetter = (character: string): string => character.normalize('NFD').charAt(0);

const latinAdvance = (character: string): number => {
	const code = latinAdvances.charCodeAt(baseLetter(character).charCodeAt(0) - 32);
	return Number.isNaN(code) ? (/\p{L}|\p{M}/u.test(character) ? unlistedLetter : unlistedSymbol) : (code - 48) * 0.02;
};

const tracking = -0.02;

const measureCharacter = (character: string): number =>
	isEastAsian(character) ? 1 : (wideAdvances[character] ?? latinAdvance(character)) + tracking;

const advances = new Map<string, number>();

const advanceOf = (character: string): number => {
	const known = advances.get(character);
	if (known !== undefined) return known;
	const advance = measureCharacter(character);
	advances.set(character, advance);
	return advance;
};

export const widthOf = (text: string): number => Array.from(text).reduce((width, character) => width + advanceOf(character), 0);
