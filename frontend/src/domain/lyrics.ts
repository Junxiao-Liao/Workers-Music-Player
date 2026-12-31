export type SungCue = {
	kind: 'line';
	timeMs: number;
	text: string;
	translation: string | null;
};

export type RestCue = {
	kind: 'rest';
	timeMs: number;
};

export type LyricCue = SungCue | RestCue;

export type Lyrics = { kind: 'synced'; cues: readonly LyricCue[] } | { kind: 'plain'; text: string } | { kind: 'none' };

type StampedText = { timesMs: readonly number[]; texts: string[] };
type Moment = { timeMs: number; texts: readonly string[] };

const longRestMs = 5_000;
const sungLineMs = 8_000;
const cueToleranceMs = 30;

const stamp = String.raw`\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\]`;
const stampedLine = new RegExp(String.raw`^\s*((?:${stamp}\s*)+)(.*)$`);
const inlineStamps = new RegExp(String.raw`${stamp}|<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>`, 'g');
const stampParts = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const metadataLine = /^\s*\[(?:[a-z#][\w -]*)\s*:[^\]]*\]\s*$/i;
const offsetTag = /^\s*\[offset\s*:\s*([+-]?\d+)\s*\]\s*$/im;
const wordless = /^[\s♩♪♫♬🎵🎶]*$/u;

const readableLines = (source: string) => source.replaceAll('\uFEFF', '').split(/\r\n|\r|\n/);

const spokenText = (text: string) => {
	const spoken = text.replace(inlineStamps, '').replace(/\s+/g, ' ').trim();
	return wordless.test(spoken) ? '' : spoken;
};

const timesOf = (stamps: string) =>
	[...stamps.matchAll(stampParts)].map(
		([, minutes = '0', seconds = '0', fraction = '0']) => Number(minutes) * 60_000 + Number(seconds) * 1_000 + Number(fraction.padEnd(3, '0'))
	);

function stampedTexts(lines: readonly string[]): StampedText[] {
	return lines.reduce<StampedText[]>((entries, line) => {
		const [, stamps, text = ''] = stampedLine.exec(line) ?? [];
		if (stamps) entries.push({ timesMs: timesOf(stamps), texts: [spokenText(text)] });
		else if (!metadataLine.test(line)) entries.at(-1)?.texts.push(spokenText(line));
		return entries;
	}, []);
}

function momentsOf(entries: readonly StampedText[], offsetMs: number): Moment[] {
	const texts = new Map<number, Set<string>>();
	for (const entry of entries) {
		for (const timeMs of entry.timesMs) {
			const shiftedMs = Math.max(0, timeMs - offsetMs);
			const together = texts.get(shiftedMs) ?? new Set<string>();
			entry.texts.filter(Boolean).forEach((text) => together.add(text));
			texts.set(shiftedMs, together);
		}
	}
	return [...texts].map(([timeMs, together]) => ({ timeMs, texts: [...together] })).sort((a, b) => a.timeMs - b.timeMs);
}

const isWordless = (moment: Moment | undefined) => moment?.texts.length === 0;

function cuesOf(moments: readonly Moment[]): LyricCue[] {
	const distinct = moments.filter((moment, index) => !isWordless(moment) || !isWordless(moments[index - 1]));
	const [first] = distinct;
	const intro: LyricCue[] = first && !isWordless(first) && first.timeMs >= longRestMs ? [{ kind: 'rest', timeMs: 0 }] : [];
	return intro.concat(
		distinct.flatMap(({ timeMs, texts }, index): LyricCue[] => {
			const next = distinct[index + 1];
			const untilNextMs = (next?.timeMs ?? Infinity) - timeMs;
			const [text, ...translations] = texts;
			if (text === undefined) return untilNextMs >= longRestMs ? [{ kind: 'rest', timeMs }] : [];
			const line: LyricCue = { kind: 'line', timeMs, text, translation: translations.join('\n') || null };
			const fallsSilent = !isWordless(next) && untilNextMs >= sungLineMs + longRestMs;
			return fallsSilent ? [line, { kind: 'rest', timeMs: timeMs + sungLineMs }] : [line];
		})
	);
}

function plainText(lines: readonly string[]): string {
	return lines
		.filter((line) => !metadataLine.test(line))
		.map((line) => line.replace(inlineStamps, '').trimEnd())
		.join('\n')
		.trim();
}

export function parseLyrics(source: string | null): Lyrics {
	if (!source) return { kind: 'none' };
	const lines = readableLines(source);
	const offsetMs = Number(offsetTag.exec(lines.join('\n'))?.[1] ?? 0);
	const cues = cuesOf(momentsOf(stampedTexts(lines), offsetMs));
	if (cues.some((cue) => cue.kind === 'line')) return { kind: 'synced', cues };
	const text = plainText(lines);
	return text ? { kind: 'plain', text } : { kind: 'none' };
}

export function activeCueIndex(cues: readonly LyricCue[], positionMs: number): number {
	const upcoming = cues.findIndex((cue) => cue.timeMs > positionMs + cueToleranceMs);
	return upcoming === -1 ? cues.length - 1 : upcoming - 1;
}

export function sungLineAt(lyrics: Lyrics, positionMs: number): string | null {
	if (lyrics.kind !== 'synced') return null;
	const cue = lyrics.cues[activeCueIndex(lyrics.cues, positionMs)];
	return cue?.kind === 'line' ? cue.text : null;
}
