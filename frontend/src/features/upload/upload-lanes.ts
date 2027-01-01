type LaneWork<Item> = {
	next: () => Item | undefined;
	run: (item: Item) => Promise<void>;
};

export function createLane<Item>({ next, run }: LaneWork<Item>): () => void {
	let busy = false;
	const drain = async () => {
		if (busy) return;
		busy = true;
		try {
			for (let item = next(); item !== undefined; item = next()) await run(item);
		} finally {
			busy = false;
		}
	};
	return () => void drain();
}
