import { useEffect, useEffectEvent, useState } from 'react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';

export type SearchItems<Item> = (query: string, signal: AbortSignal) => Promise<readonly Item[]>;

type SearchState<Item> = {
	status: 'pending' | 'ready' | 'failed';
	items: readonly Item[];
};

export function useAsyncSearch<Item>(search: SearchItems<Item>, query: string, enabled: boolean): SearchState<Item> {
	const settledQuery = useDebouncedValue(query.trim(), 200);
	const [state, setState] = useState<SearchState<Item>>({ status: 'pending', items: [] });

	const runSearch = useEffectEvent(search);

	useEffect(() => {
		if (!enabled) return;
		const controller = new AbortController();
		const settle = (next: (current: SearchState<Item>) => SearchState<Item>) => {
			if (!controller.signal.aborted) setState(next);
		};
		setState((current) => ({ ...current, status: 'pending' }));
		runSearch(settledQuery, controller.signal).then(
			(items) => settle(() => ({ status: 'ready', items })),
			() => settle(() => ({ status: 'failed', items: [] }))
		);
		return () => controller.abort();
	}, [settledQuery, enabled]);

	return state;
}
