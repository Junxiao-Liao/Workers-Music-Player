import { isEastAsian, widthOf } from './script';

const segmentsOf = (() => {
	const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
	return (text: string): readonly string[] => (segmenter ? Array.from(segmenter.segment(text), ({ segment }) => segment) : Array.from(text));
})();

const runs = /[\u3005-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef\u{20000}-\u{323af}]+\s*|[^\s\u3005-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef\u{20000}-\u{323af}]+\s*/gu;
const closesPhrase = /^[\p{Pe}\p{Pf}\p{Po}々ー]/u;
const opensPhrase = /[\p{Ps}\p{Pi}]$/u;
const splittable = 4;

const halves = (word: string): readonly string[] => {
	const characters = Array.from(word);
	if (characters.length < splittable) return [word];
	const middle = Math.ceil(characters.length / 2);
	return [characters.slice(0, middle), characters.slice(middle)].flatMap((half) => halves(half.join('')));
};

const keepPunctuation = (phrases: readonly string[], phrase: string): readonly string[] => {
	const previous = phrases.at(-1);
	const attached = previous !== undefined && (closesPhrase.test(phrase) || opensPhrase.test(previous)) && isEastAsian(previous + phrase);
	return attached ? [...phrases.slice(0, -1), previous + phrase] : [...phrases, phrase];
};

const phrasesOf = (title: string): readonly string[] =>
	(title.match(runs) ?? [title])
		.flatMap((run) => (isEastAsian(run) ? segmentsOf(run).flatMap(halves) : [run]))
		.reduce(keepPunctuation, []);

export type Word = readonly string[];

const audioExtension = /\.(?:flac|mp3|m4a|wav|opus|ogg|aac|wma)$/i;

const spoken = (title: string): string => {
	const name = title.replace(audioExtension, '') || title;
	return /\s/.test(name) ? name : name.replace(/(?<=.)_+(?=.)/g, ' ');
};

const vowel = 'aeiouyáéíóúäöü';
const consonant = `[^${vowel}\\W]`;
const togetherPairs = '(?:[bcfgp][lr]|[dt]r|[cpst]h|ck|qu)';
const syllableEnd = new RegExp(`[${vowel}](?=${togetherPairs}[${vowel}])|[${vowel}]${consonant}(?=${consonant}[${vowel}])|[${vowel}](?=${consonant}[${vowel}])`, 'giu');
const shortestPart = 3;
const writtenBreak = /(?<=[\p{L}\p{N}][-–/])(?=[\p{L}\p{N}])/u;

const syllablePair = (word: string): readonly string[] => {
	const length = word.trimEnd().length;
	const middle = length / 2;
	const [cut] = Array.from(word.matchAll(syllableEnd), (match) => match.index + match[0].length)
		.filter((end) => end >= shortestPart && length - end >= shortestPart)
		.sort((left, right) => Math.abs(left - middle) - Math.abs(right - middle));
	return cut === undefined ? [word] : [`${word.slice(0, cut)}-`, word.slice(cut)];
};

const brokenToFit = (word: string, limit: number): Word => {
	if (isEastAsian(word) || widthOf(word.trimEnd()) <= limit) return [word];
	const written = word.split(writtenBreak);
	const parts = written.length > 1 ? written : syllablePair(word);
	return parts.length > 1 ? parts.flatMap((part) => brokenToFit(part, limit)) : parts;
};

export const wordsOfTitle = (title: string, limit: number): readonly Word[] => phrasesOf(spoken(title)).map((phrase) => brokenToFit(phrase, limit));
