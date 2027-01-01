import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { isPlayerEntry } from '../../components/player/player-mark';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useSessionQuery } from '../../queries/session';
import type { TrackSort } from '../../queries/tracks';
import { defaultSort, parseSort } from './song-sort';

export function useSongView() {
	const [params, setParams] = useSearchParams();
	const { state } = useLocation();
	const preferred = useSessionQuery().data?.preferences.defaultLibrarySort;
	const linkedQuery = params.get('q') ?? '';
	const writtenQuery = useRef(linkedQuery);
	const [filter, setFilter] = useState(linkedQuery);
	const q = useDebouncedValue(filter.trim());

	const write = useCallback(
		(name: 'q' | 'sort', value: string) =>
			setParams(
				(current) => {
					const next = new URLSearchParams(current);
					if (value) next.set(name, value);
					else next.delete(name);
					return next;
				},
				{ replace: true, preventScrollReset: true, state }
			),
		[setParams, state]
	);

	useEffect(() => {
		if (q === writtenQuery.current || isPlayerEntry(state)) return;
		writtenQuery.current = q;
		write('q', q);
	}, [q, state, write]);

	useEffect(() => {
		if (linkedQuery === writtenQuery.current) return;
		writtenQuery.current = linkedQuery;
		setFilter(linkedQuery);
	}, [linkedQuery]);

	return {
		filter,
		setFilter,
		q,
		sort: parseSort(params.get('sort')) ?? parseSort(preferred) ?? defaultSort,
		setSort: (sort: TrackSort) => write('sort', sort)
	};
}
