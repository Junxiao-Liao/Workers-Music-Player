type LaneWork<Item> = {
	limit: number;
	next: () => Item | undefined;
	run: (item: Item) => Promise<void>;
};

export function createLane<Item>({ limit, next, run }: LaneWork<Item>): () => void {
	let occupied = 0;
	const release = () => {
		occupied -= 1;
		advance();
	};
	const start = (item: Item) => {
		occupied += 1;
		run(item).then(release, release);
	};
	const advance = () => {
		for (let item = occupied < limit ? next() : undefined; item !== undefined; item = occupied < limit ? next() : undefined) start(item);
	};
	return advance;
}
