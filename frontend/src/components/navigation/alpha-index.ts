export const letterIndexThreshold = 100;

const letterOrder = [...'#ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

export type Lettered = { initial: string };

export function lettersOf(items: readonly Lettered[]): readonly string[] {
	const present = new Set(items.map((item) => item.initial));
	return letterOrder.filter((letter) => present.has(letter));
}

export function indexOfLetter(items: readonly Lettered[], letter: string): number {
	return items.findIndex((item) => item.initial === letter);
}
