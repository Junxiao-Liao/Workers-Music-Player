const separators = /[,，、;；]/;

export const joinArtists = (names: readonly string[]): string => names.join(', ');

const leadingName = (text: string, known: readonly string[]): string | null =>
	known.find((name) => text.startsWith(name) && /^\s*([,，、;；]|$)/.test(text.slice(name.length))) ?? null;

export function splitArtists(text: string, known: readonly string[] = []): string[] {
	const longestFirst = [...known].filter(Boolean).sort((a, b) => b.length - a.length);
	const read = (rest: string, names: readonly string[]): readonly string[] => {
		const trimmed = rest.trim();
		if (!trimmed) return names;
		const name = leadingName(trimmed, longestFirst) ?? (trimmed.split(separators)[0] ?? '');
		return read(trimmed.slice(name.length).trimStart().slice(1), name.trim() ? [...names, name.trim()] : names);
	};
	return [...new Set(read(text, []))];
}
