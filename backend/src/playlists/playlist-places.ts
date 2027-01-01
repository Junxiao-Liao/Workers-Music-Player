type Placed = { id: string };

export function indexAmongShown(rows: readonly Placed[], shown: ReadonlySet<string>, target: number): number {
	const places = rows.flatMap(({ id }, index) => (shown.has(id) ? [index] : []));
	const following = places[Math.max(0, target)];
	if (following !== undefined) return following;
	const last = places.at(-1);
	return last === undefined ? rows.length : last + 1;
}
