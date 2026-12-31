const pinyinOrder = new Intl.Collator('zh-u-co-pinyin');

const firstCharacterByInitial = [
	['a', '吖'], ['b', '丷'], ['c', '嚓'], ['d', '咑'], ['e', '妸'], ['f', '发'], ['g', '旮'], ['h', '哈'],
	['j', '丌'], ['k', '咔'], ['l', '垃'], ['m', '呣'], ['n', '拏'], ['o', '喔'], ['p', '妑'], ['q', '七'],
	['r', '呥'], ['s', '仨'], ['t', '他'], ['w', '屲'], ['x', '夕'], ['y', '丫'], ['z', '帀']
] as const;

const latinByLetter: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i' };

const pinyinInitial = (character: string): string =>
	firstCharacterByInitial.filter(([, first]) => pinyinOrder.compare(first, character) <= 0).at(-1)?.[0] ?? '';

const foldCharacter = (character: string): string =>
	/\p{Script=Han}/u.test(character) ? `${pinyinInitial(character)}${character}` : (latinByLetter[character] ?? character);

const foldText = (text: string): string =>
	Array.from(text.trim().normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase(), foldCharacter).join('');

const startsWithLetter = (key: string): boolean => /^[a-z]/.test(key);

export function sortKeyOf(text: string): string {
	const folded = foldText(text);
	return startsWithLetter(folded) ? folded : `#${folded}`;
}

export function initialOf(sortKey: string): string {
	return startsWithLetter(sortKey) ? sortKey.charAt(0).toUpperCase() : '#';
}
